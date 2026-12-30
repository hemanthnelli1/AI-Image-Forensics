"""Local integration checks using NASA astronaut (public domain) and synthetic fixtures."""
import os
import time
import tempfile
from pathlib import Path
from io import BytesIO
from unittest.mock import patch
from PIL import Image,ImageDraw
from skimage.data import astronaut
from config import Config


def fixtures():
    base=Image.fromarray(astronaut())
    yield "photo",base,94
    yield "social",base.resize((320,320)),38
    yield "crop",base.crop((90,50,400,400)),90
    yield "resize",base.resize((350,350)),90
    yield "tiny",base.resize((72,72)),90
    yield "recompressed",base,20
    edit=base.copy()
    edit.paste(base.crop((50,50,160,160)),(280,150))
    yield "paste",edit,90
    yield "noexif",base,None
    yield "alpha",Image.new("RGBA",(400,350),(100,0,150,110)),None
    for title,size in [("desktop",(1366,768)),("mobile",(390,844)),("chat",(390,844)),("document",(520,720)),("composite",(600,400)),("drawing",(400,380))]:
        im=Image.new("RGB",size,"white")
        d=ImageDraw.Draw(im)
        if title=="drawing":
            d.ellipse((30,10,340,340),fill="orange")
            d.polygon([(10,300),(120,100),(340,240)],fill="purple")
        else:
            if title=="composite":im.paste(base.resize((300,300)),(150,50))
            for i in range(10, size[1]-30,34):
                offset=80 if title=="chat" and i%4==0 else 10
                if title!="document":d.rectangle((offset,i,offset+235,i+23),fill="#ebe9fb")
                d.text((offset+3,i+3),"TrueLensX   /   Evidence note 2026",fill="black")
        yield title,im,None


def test_workflow():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        Config.DATABASE_NAME=root/"test.db"
        Config.UPLOADS_DIR=root/"uploads"
        Config.OUTPUTS_DIR=root/"outputs"
        Config.REPORTS_DIR=root/"reports"
        import app, investigation
        client=app.app.test_client()
        for _ in range(100):
            if investigation.status!="Model loading":break
            time.sleep(.2)
        assert investigation.status=="Model ready"
        headers={"X-Case-Key":"b"*64,"Origin":"https://truelensx.vercel.app"}
        def post(buf,name="test.jpg"):
            return client.post("/api/analyze",headers=headers,data={"image":(BytesIO(buf),name)})
        for i,(title,im,q) in enumerate(fixtures()):
            buf=BytesIO()
            im.save(buf,"JPEG" if q else "PNG",quality=q or 90)
            response=post(buf.getvalue(),title+(".jpg" if q else ".png"))
            r=response.json
            assert response.status_code==200 and r["status"]=="Complete",r
            print(title,r["context"]["labels"],r["model"].get("raw_score"),r["duration_ms"],flush=True)
            if title in ("chat","drawing","mobile","desktop","document","alpha","tiny"):
                assert not r["model"]["applicable"]
            if title=="photo":
                assert r["model"].get("raw_score") is not None
                Path(tempfile.gettempdir(),"lens-nasa.jpg").write_bytes(buf.getvalue())
            if title=="desktop":
                Path(tempfile.gettempdir(),"lens-desktop.png").write_bytes(buf.getvalue())
            assert len(r["layers"])==6
            for path in r["layers"].values():
                Image.open(BytesIO(client.get(path).data)).verify()
            with client.get(r["original_image"],headers=headers) as original:
                assert original.headers.get("Access-Control-Allow-Origin")
            pdf=client.get(r["report"])
            assert pdf.data.startswith(b"%PDF") and pdf.mimetype=="application/pdf"
            with client.get(r["report"]+"?download=1") as attachment:
                assert "attachment" in attachment.headers["Content-Disposition"]
            if title=="photo":Path(tempfile.gettempdir(),"lens-case.pdf").write_bytes(pdf.data)
            pdf.close()
        assert len(client.get("/api/history",headers=headers).json["history"])==i+1
        assert not client.get("/api/history",headers={"X-Case-Key":"c"*64}).json["history"]
        assert client.delete("/api/history/"+r["id"],headers=headers).status_code==200
        assert client.get(r["report"]).status_code==404
        assert post(b"invalid").status_code==400
        assert post(b"invalid","test.txt").status_code==400
        assert post(bytes(20971521)).status_code in (400,413)
        with patch("evidence.residual",side_effect=RuntimeError("induced failure")):
            partial=post(buf.getvalue(),"test.png").json
            assert partial["status"]=="Partial" and "Noise" not in partial["layers"] and partial["report"]
        with patch("evidence.decode",side_effect=TimeoutError()):
            assert post(buf.getvalue(),"test.png").status_code==504
        print("PASS")


if __name__=="__main__":
    test_workflow()
