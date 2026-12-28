"""Train a reproducible TF-IDF/logistic regression artifact from an authorized CSV."""
import argparse
import csv
import json
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split


def load_split(dataset: Path):
    documents: dict[str, int] = {}
    with dataset.open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            text = " ".join(" ".join(row.get(key) or "" for key in
                            ("title", "description", "requirements")).lower().split())
            if text:
                label = int(row["fraudulent"])
                if label not in (0, 1) or (text in documents and documents[text] != label):
                    raise ValueError("Invalid label or conflicting duplicate")
                documents[text] = label
    return train_test_split(
        list(documents), list(documents.values()), test_size=0.2,
        stratify=list(documents.values()), random_state=42,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    train, test, train_y, test_y = load_split(args.dataset)
    tfidf = TfidfVectorizer(ngram_range=(1, 2), max_features=50_000)
    model = LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42)
    model.fit(tfidf.fit_transform(train), train_y)
    x_test = tfidf.transform(test)
    labels = model.predict(x_test)
    metrics = {
        "precision": precision_score(test_y, labels, zero_division=0),
        "recall": recall_score(test_y, labels, zero_division=0),
        "f1": f1_score(test_y, labels, zero_division=0),
        "pr_auc": average_precision_score(test_y, model.predict_proba(x_test)[:, 1]),
        "train_size": len(train), "test_size": len(test),
    }
    artifact = {"schema": 1, "version": "EMSCAD-TFIDF-LR-v1", "vocabulary": tfidf.vocabulary_,
                "idf": tfidf.idf_.tolist(), "weights": model.coef_[0].tolist(),
                "intercept": float(model.intercept_[0]), "metrics": metrics}
    args.output.write_text(json.dumps(artifact, default=int), encoding="utf-8")
    print(json.dumps(metrics))


if __name__ == "__main__":
    main()
