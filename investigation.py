import logging
from functools import lru_cache
import re
import time
from datetime import datetime, timezone
from threading import Event, Lock, Thread
from uuid import uuid4
from pathlib import Path
from PIL import Image
from flask import request, jsonify
from werkzeug.exceptions import HTTPException
from config import Config
import evidence
import cases
from case_pdf import write

log = logging.getLogger("TrueLensX")
jobs = {}
lock = Lock()
status = "Model loading"


@lru_cache(maxsize=1)
def model_version():
    return evidence.sha256(Config.MODEL_SAVE_PATH)[:12]


class Cancelled(Exception):
    pass


def start_model():
    global status, predict_image
    try:
        if Config.LITE_RUNTIME:
            from predict_lite import predict_image, model, input_tensor, inference_lock
            import numpy as np
            with inference_lock:
                model.set_tensor(input_tensor["index"],np.zeros((1,224,224,3),dtype=np.float32))
                model.invoke()
        else:
            from predict import predict_image,model
            import numpy as np
            model(np.zeros((1,224,224,3),dtype=np.float32))
        status = "Model ready"
    except Exception:
        status = "Degraded"
        log.exception("Model startup failed")


def housekeeping():
    while True:
        try:
            cases.expire()
            for k,j in list(jobs.items()):
                if time.monotonic()-j["start"]>600:
                    jobs.pop(k,None)
        except Exception:
            log.exception("Case cleanup failed")
        time.sleep(300)


def owner():
    return cases.account(request.headers.get("X-Case-Key",""))


def register(app):
    Thread(target=start_model,daemon=True).start()
    Thread(target=housekeeping,daemon=True).start()

    @app.get("/api/health")
    def health():
        return jsonify(success=True,status="online" if status=="Model ready" else "degraded",
                       model=Config.MODEL_NAME,readiness=status,version=2)

    @app.get("/api/history")
    def history():
        return jsonify(success=True,history=cases.list_cases(owner()) if owner() else [])

    @app.delete("/api/history/<key>")
    def delete(key):
        if owner() and cases.remove(owner(),key):
            return jsonify(success=True)
        return jsonify(message="Case unavailable"),404

    @app.route("/api/progress/<token>",methods=["GET","DELETE"])
    def progress(token):
        job = jobs.get(token)
        if not job or not owner() or job["owner"]!=owner():
            return jsonify(stages=[])
        if request.method=="DELETE":
            job["cancel"].set()
        return jsonify(stages=job["stages"], initial=job.get("initial"))

    @app.post("/api/analyze")
    def analyze():
        token=request.headers.get("X-Job",uuid4().hex)
        if not re.fullmatch("[a-f0-9]{32}",token):
            return jsonify(message="Invalid investigation ID"),400
        start=time.monotonic()
        stages=[]
        cancel=Event()
        job=dict(owner=owner(),cancel=cancel,stages=stages,start=start)
        if jobs.setdefault(token,job) is not job:
            return jsonify(message="Use a new investigation ID"),409
        key=uuid4().hex
        case=dict(id=key,date=datetime.now(timezone.utc).isoformat(timespec="seconds"),
                  stages=stages,warnings=[],layers={},report_status="Unavailable")
        def run(name,fn=None,optional=False):
            if cancel.is_set():
                raise Cancelled()
            if time.monotonic()-start>260:
                raise TimeoutError()
            step=dict(name=name,state="running" if fn else "skipped")
            stages.append(step)
            then=time.monotonic()
            try:
                if fn:
                    result=fn()
                    step.update(state="completed")
                    return result
            except Exception:
                step.update(state="failed")
                if not optional:
                    raise
                log.exception("Unavailable stage %s for %s",name,key)
                case["warnings"].append(name+" unavailable")
            finally:
                step["ms"]=round((time.monotonic()-then)*1000,1)

        def receive():
            file=request.files.get("image")
            if not file or Path(file.filename).suffix.lower() not in (".jpeg",".jpg",".webp",".bmp",".png",".tiff",".tif"):
                raise ValueError("Select a supported still image.")
            path=Config.UPLOADS_DIR/(key+Path(file.filename).suffix.lower())
            file.save(path)
            evidence.validate(path)
            case.update(filename=Path(file.filename).name[:160],original_image="/uploads/"+path.name)
            return path
        saved=False
        try:
            path=run("Validation",receive)
            with lock:
                sample,dna=run("Decode",lambda:evidence.decode(path))
                ctx=run("Context",lambda:evidence.context(sample,dna))
                run("Fingerprint",lambda:evidence.fingerprint(path,dna))
                applicable,quality=evidence.route(ctx,dna)
                case.update(context=ctx,dna=dna,quality=quality)
                model=dict(name=Config.MODEL_NAME,version=model_version(),
                           applicable=applicable,labels=list(Config.CLASS_NAMES.values()),threshold=.5)
                if applicable and status!="Model ready":
                    case["warnings"].append(status)
                result=run("Inference",(lambda:predict_image(path)) if applicable and status=="Model ready" else None,True)
                if result:
                    model.update(raw_score=result["raw_score"],ms=stages[-1]["ms"])
                case["model"]=model
                job["initial"] = dict(labels=ctx["labels"],quality=quality,raw_score=model.get("raw_score"))
                case["measurements"]=evidence.layers(sample,key,case["layers"],run)
                case["findings"]=run("Interpretation",lambda:evidence.interpret(case))
                report=run("Report",lambda:write(case),True)
                if report:
                    case.update(report_status="Ready",report="/api/report/"+report.name)
                case.update(status="Partial" if case["warnings"] else "Complete",
                            duration_ms=round((time.monotonic()-start)*1000))
                if cancel.is_set():
                    raise Cancelled()
                cases.save(owner() or uuid4().hex,case)
                saved=True
                log.info("Case %s %s in %s ms",key,case["status"],case["duration_ms"])
                return jsonify(success=True,**case)
        except HTTPException:
            raise
        except Cancelled:
            return jsonify(message="Investigation cancelled"),409
        except TimeoutError:
            return jsonify(message="Processing timed out"),504
        except (Image.DecompressionBombError,ValueError,OSError,SyntaxError) as exc:
            if len(stages)<=2:
                return jsonify(message=str(exc) if type(exc)==ValueError else "Invalid, oversized or damaged image."),400
            log.exception("Processing failed")
            return jsonify(message="Processing failed. Try a smaller image."),500
        finally:
            if not saved:
                cases.clean(key)

