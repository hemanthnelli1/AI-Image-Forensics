from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import simpleSplit
from config import Config


def write(case):
    dest = Config.REPORTS_DIR/(case["id"]+"_Forensics_Report.pdf")
    pdf = Canvas(str(dest),pagesize=(600,840))
    pdf.setTitle("TrueLensX / "+case["id"])
    def page(title):
        pdf.setFillColorRGB(.075,.055,.09)
        pdf.rect(0,740,600,100,fill=1,stroke=0)
        pdf.setFillColorRGB(1,.2,.27)
        pdf.setFont("Helvetica-Bold",13)
        pdf.drawString(36,802,"TRUELENSX    /    ADAPTIVE FORENSIC INTELLIGENCE")
        pdf.setFillColorRGB(1,1,1)
        pdf.setFont("Helvetica-Bold",23)
        pdf.drawString(36,762,title)
        pdf.setFillColorRGB(.16,.12,.2)
        pdf.setFont("Courier",9)
        pdf.drawString(36,717,case["id"]+"    "+case["date"])
        pdf.drawString(36,26,"Investigative observations only  /  No legal certification")
        pdf.drawRightString(564,26,str(pdf.getPageNumber()))
    def image(name,x,y,w,h):
        if name in case["layers"]:
            path=Config.OUTPUTS_DIR/case["layers"][name].split("/")[-1]
            pdf.drawImage(str(path),x,y,w,h,preserveAspectRatio=True,anchor="c")
    page("Investigation brief")
    image("Original",36,522,208,170)
    f=case["findings"]
    dna=case["dna"]
    y=670
    def line(label,value,x=36,width=528):
        nonlocal y
        lines=simpleSplit(str(value),"Helvetica",11,width)
        if y-14*len(lines)<55:
            pdf.showPage()
            page("Evidence notes")
            y=685
        pdf.setFont("Helvetica-Bold",10)
        pdf.setFillColorRGB(.60,.08,.17)
        pdf.drawString(x,y,label.upper())
        pdf.setFillColorRGB(.14,.11,.16)
        pdf.setFont("Helvetica",11)
        for s in lines:
            y-=14
            pdf.drawString(x,y,s)
        y-=24
    line("Image type",", ".join(case["context"]["labels"]),265,290)
    line("Finding",f["main"],265,290)
    line("Manipulation",f["manipulation"],265,290)
    y=min(y,492)
    line("Evidence quality / source",case["quality"]+"  /  "+f["source"])
    line("Image DNA",f'{dna["format"]}   {dna["width"]} x {dna["height"]}   {dna["mode"]}   {dna["size_bytes"]} bytes   dHash {dna["dhash"]}')
    line("SHA-256",dna["sha256"])
    model=case["model"]
    assessment = ("Raw AI-class output %.4f at threshold 0.5, %s ms" % (model["raw_score"],model["ms"])
                  if "raw_score" in model else "Inference unavailable" if model["applicable"] else "Skipped for this context or quality")
    line("Model",f'{model["name"]} / {model["version"]}    {assessment}')
    line("Selected EXIF","   /   ".join(k+" "+v for k,v in dna["exif"].items()) or "No selected tags found")
    line("Observations"," ".join(f["supporting"]+f["conflicting"]+f["neutral"]+case["warnings"]))
    line("Limits"," ".join(f["limitations"]))
    pdf.showPage()
    page("Forensic plates")
    for i,name in enumerate(["Original","ELA","Noise","Edges","Texture","Frequency"]):
        x,y=36+i%2*270,500-i//2*195
        pdf.setFont("Helvetica-Bold",11)
        pdf.drawString(x,y+182,name if name in case["layers"] else name+" unavailable")
        image(name,x,y,248,172)
    y=96
    line("Sampling",f'{dna["sample"]} px / JPEG Q90 ELA x15 / Gaussian residual radius 1 x10 / LBP 16,2 / log FFT. Compression differences alone cannot establish editing.')
    pdf.save()
    return dest

