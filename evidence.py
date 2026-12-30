"""Bounded, descriptive observations. No trained domain recognizer is assumed."""
import numpy as np
from PIL import Image, ImageFilter, ImageOps, ImageStat
from metadata import sha256
from config import Config
from compression import estimate_compression

LIMIT = 20 * 1024**2


def validate(path):
    if path.stat().st_size > LIMIT:
        raise ValueError("Maximum image size is 20 MiB.")
    with Image.open(path) as im:
        if im.format not in ("JPEG", "PNG", "BMP", "TIFF", "WEBP") or getattr(im, "n_frames", 1) != 1:
            raise ValueError("Only single still images are supported.")
        if im.width * im.height > 24000000 or max(im.size) > 16000 or min(im.size) < 8:
            raise ValueError("Use 8–16,000 pixels per side and at most 24 megapixels.")
        im.verify()


def decode(path):
    with Image.open(path) as im:
        ex = im.getexif()
        tags = {271:"Make",272:"Model",305:"Software",306:"Modified",274:"Orientation",
                36867:"DateTimeOriginal",36868:"Digitized",33437:"FNumber",33434:"Exposure"}
        try:
            inner = ex.get_ifd(34665)
        except Exception:
            inner = {}
        safe = {name:str(ex.get(i,inner.get(i)))[:96] for i,name in tags.items() if i in ex or i in inner}
        dna = dict(format=im.format, mode=im.mode, width=im.width, height=im.height,
                   size_bytes=path.stat().st_size, exif=safe,
                   transparency="A" in im.getbands() or "transparency" in im.info)
        im.load()
        im.thumbnail((960,960),Image.Resampling.LANCZOS)
        sample = ImageOps.exif_transpose(im).convert("RGB")
        dna["display_size"] = [dna["height"],dna["width"]] if ex.get(274) in (5,6,7,8) else [dna["width"],dna["height"]]
        dna["sample"] = list(sample.size)
        return sample,dna


def context(sample,dna):
    pixels = np.asarray(sample.convert("L"))
    delta = np.abs(np.diff(pixels.astype(int),axis=1))
    flat = float((delta <= 1).mean())
    strong = float((delta > 45).mean())
    white = float((pixels >= 235).mean())
    lines = int(((delta > 45).mean(axis=1) > .04).sum())
    palette = len(sample.resize((96,96)).getcolors(10000))
    camera = bool(dna["exif"].get("Model"))
    screen = (dna["width"],dna["height"]) in [(1920,1080),(1366,768),(1080,1920),(1280,720),(1440,900),(2560,1440)] or dna["height"] >= 1.85*dna["width"]
    labels = []
    if white > .64 and lines > 5 and not screen:
        labels.append("Document or text layout")
    if flat > .58 and (screen or (strong > .012 and not labels)) and not camera:
        labels.append("Possible screenshot")
    if not labels and (palette < 500 or flat > .76 or dna["transparency"]):
        labels.append("Graphic or illustration")
    if not screen and palette>800 and flat > .48 and strong > .03 and lines > 12:
        labels.append("Possible text composite")
    if not labels and flat < .46 and palette > 1200 and (camera or dna["format"]=="JPEG"):
        labels.append("Likely photographic")
    if "Likely photographic" in labels:
        import cv2
        factory = getattr(cv2,"CascadeClassifier",None)
        cascade = factory(cv2.data.haarcascades+"haarcascade_frontalface_default.xml") if factory else None
        if cascade is not None and not cascade.empty() and len(cascade.detectMultiScale(pixels,1.15,5,minSize=(48,48))):
            labels.append("Possible portrait")
    return dict(labels=labels or ["Unknown"],camera_tag=camera, flat_fraction=round(flat,4),
                edge_fraction=round(strong,4), bright_fraction=round(white,4), dense_rows=lines,
                unique_sample_colors=palette)


def fingerprint(path,dna):
    with Image.open(path) as im:
        a = np.asarray(ImageOps.exif_transpose(im.convert("L")).resize((9,8)))
    dna.update(sha256=sha256(path),dhash=np.packbits(a[:,1:] > a[:,:-1]).tobytes().hex(),
               compression=estimate_compression(path),credentials="Credential inspection unavailable")


def route(ctx,dna):
    reasons = []
    if min(dna["width"],dna["height"]) < 224:
        reasons.append("Low resolution")
    if dna["compression"].get("avg_quantization",0) >= 70:
        ctx["labels"].append("Strong JPEG compression")
        reasons.append("Coarse quantization can obscure detail")
    applicable = "Likely photographic" in ctx["labels"] and not reasons
    return applicable, ", ".join(reasons) or "Uncertain processing history"


def residual(sample):
    from PIL import ImageChops
    gray = sample.convert("L")
    noise = ImageChops.difference(gray,gray.filter(ImageFilter.GaussianBlur(1)))
    grid = list(noise.resize((4,4),Image.Resampling.BOX).getdata())
    peak = grid.index(max(grid))
    return noise.point(lambda p:min(255,p*10)),dict(mean_absolute_residual=round(ImageStat.Stat(noise).mean[0],3),
        strongest_cell=[peak%4+1,peak//4+1] if max(grid)>min(grid) else None, grid=grid)


def layers(sample,key,output,run):
    from tempfile import TemporaryDirectory
    from pathlib import Path
    measurements = {}
    with TemporaryDirectory() as tmp:
        source = Path(tmp)/(key+".png")
        sample.save(source)
        def ela():
            from ela import generate_ela
            return Image.open(generate_ela(source)).copy()
        def frequency():
            from fft import compute_fft
            spec = compute_fft(source)[1]
            return Image.fromarray((255*spec/max(1,float(spec.max()))).astype("uint8"))
        def texture():
            from texture import extract_features, POINTS
            _,lbp,features = extract_features(source)
            measurements.update(features)
            return Image.fromarray((lbp*(255/(POINTS+1))).astype("uint8"))
        def noise():
            im,stats = residual(sample)
            measurements.update(stats)
            return im
        for name,fn in [("Original",lambda:sample),("Noise",noise),("Edges",lambda:sample.convert("L").filter(ImageFilter.FIND_EDGES)),
                        ("ELA",ela),("Frequency",frequency),("Texture",texture)]:
            def make():
                im = fn()
                target = Config.OUTPUTS_DIR/f"{key}_{name}.png"
                im.save(target,compress_level=2)
                output[name] = "/api/image/"+target.name
            run(name,make,optional=True)
    return measurements


def interpret(case):
    ctx,model = case["context"],case["model"]
    score = model.get("raw_score")
    finding = "Insufficient evidence"
    if score is not None:
        finding = "AI class favored" if score>.5 else "Photographic class favored" if score<.5 else "Inconclusive model output"
    cell = case["measurements"].get("strongest_cell")
    observations = ["Highest residual in grid column %s, row %s of 4. Edges and texture also produce residuals."%tuple(cell)] if cell else []
    limits = ["Image type is a visual heuristic. No source or legal verification.",
              "Missing EXIF or credentials does not imply editing. Resizing and recompression can mask edits.",
              "Grad-CAM and validated edit localization are unavailable in this workflow."]
    if "Possible screenshot" in ctx["labels"]:
        limits.append("A screen capture cannot verify the content displayed inside it.")
    if score is None:
        limits.append("No supported AI verdict for this context, quality or model state.")
    else:
        limits.append("Uncalibrated model output. Class preference cannot establish authenticity.")
    return dict(main=finding,ai=finding if score is not None else "Unavailable",
                manipulation="Undetermined",source="Source unverified",
                supporting=["Camera model tag present. Tags can be rewritten."] if ctx["camera_tag"] else [],
                conflicting=["Camera tag and graphic or text cues coexist."] if ctx["camera_tag"] and "Likely photographic" not in ctx["labels"] else [],
                neutral=observations+["%.1f%% of adjacent horizontal samples differ by at most one gray level."%(100*ctx["flat_fraction"])],
                unavailable=["Verified credentials","Edit localization"]+case["warnings"],limitations=limits)

