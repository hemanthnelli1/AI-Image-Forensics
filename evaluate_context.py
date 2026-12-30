"""Offline validation subset. Never publishes paths, images or case data."""
import csv
from collections import Counter
from sklearn.model_selection import train_test_split
from config import Config
import evidence


def evaluate(count=64):
    if Config.LITE_RUNTIME:
        from predict_lite import predict_image
    else:
        from predict import predict_image
    with open(Config.TRAIN_CSV, encoding="utf-8-sig") as src:
        rows=list(csv.DictReader(src))
    _,validation=train_test_split(rows, test_size=Config.VALIDATION_SPLIT,
        random_state=Config.RANDOM_SEED,stratify=[row["label"] for row in rows])
    counts=Counter()
    for row in validation[:count]:
        path=Config.DATASET_ROOT/row["file_name"]
        try:
            evidence.validate(path)
            sample,dna=evidence.decode(path)
            context=evidence.context(sample,dna)
            evidence.fingerprint(path,dna)
            enabled,_=evidence.route(context,dna)
            result="abstained"
            if enabled:
                result=str(int(predict_image(path)["raw_score"]>=Config.CONFIDENCE_THRESHOLD))
            counts[(row["label"],result)]+=1
        except (ValueError,OSError):
            counts[(row["label"],"invalid or missing")]+=1
    for (actual,result),n in sorted(counts.items()):
        print("CSV label",actual,"output",result,"count",n)


if __name__=="__main__":
    evaluate()
