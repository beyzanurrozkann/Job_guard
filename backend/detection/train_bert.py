"""Train a compact BERT classifier from scratch and evaluate a held-out EMSCAD split."""
import argparse
import json
from pathlib import Path

from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score

from backend.detection.train_emscad import load_split


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--epochs", type=int, default=2)
    args = parser.parse_args()
    if args.epochs < 1:
        parser.error("--epochs must be positive")

    import torch
    from tokenizers import BertWordPieceTokenizer
    from transformers import BertConfig, BertForSequenceClassification, BertTokenizerFast

    torch.manual_seed(42)
    torch.set_num_threads(4)
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    train, test, train_y, test_y = load_split(args.dataset)

    wordpiece = BertWordPieceTokenizer(lowercase=True)
    wordpiece.train_from_iterator(train, vocab_size=10_000,
                                  special_tokens=["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]"])
    tokenizer = BertTokenizerFast(tokenizer_object=wordpiece._tokenizer, do_lower_case=True)
    model = BertForSequenceClassification(BertConfig(
        vocab_size=len(tokenizer), hidden_size=64, num_hidden_layers=2, num_attention_heads=4,
        intermediate_size=128, max_position_embeddings=96, num_labels=2,
        label2id={"genuine": 0, "fraud": 1}, id2label={0: "genuine", 1: "fraud"},
    )).to(device)
    train_enc = tokenizer(train, truncation=True, max_length=96, padding="max_length", return_tensors="pt")
    test_enc = tokenizer(test, truncation=True, max_length=96, padding="max_length", return_tensors="pt")
    y = torch.tensor(train_y)
    class_sizes = torch.bincount(y, minlength=2)
    weights = (len(y) / (2.0 * class_sizes)).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4)
    model.train()
    for epoch in range(args.epochs):
        for indices in torch.randperm(len(y)).split(64):
            optimizer.zero_grad(set_to_none=True)
            logits = model(**{key: value[indices].to(device) for key, value in train_enc.items()}).logits
            torch.nn.functional.cross_entropy(logits, y[indices].to(device), weight=weights).backward()
            optimizer.step()
        print(f"Completed epoch {epoch + 1}/{args.epochs}", flush=True)

    model.eval()
    probabilities = []
    with torch.inference_mode():
        for start in range(0, len(test), 64):
            batch = {k: v[start:start + 64].to(device) for k, v in test_enc.items()}
            probabilities.extend(model(**batch).logits.softmax(-1)[:, 1].cpu().tolist())
    predictions = [int(p >= 0.5) for p in probabilities]
    metrics = {
        "precision": precision_score(test_y, predictions, zero_division=0),
        "recall": recall_score(test_y, predictions, zero_division=0),
        "f1": f1_score(test_y, predictions, zero_division=0),
        "pr_auc": average_precision_score(test_y, probabilities),
        "train_size": len(train), "test_size": len(test), "epochs": args.epochs,
    }
    args.output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(args.output, safe_serialization=True)
    tokenizer.save_pretrained(args.output)
    (args.output / "job_guard_metrics.json").write_text(json.dumps(metrics), encoding="utf-8")
    print(json.dumps(metrics), flush=True)


if __name__ == "__main__":
    main()
