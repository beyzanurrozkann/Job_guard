"""Optional trained classifiers. Unavailable models never invent scores."""
import json
import logging
import math
import os
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer


logger = logging.getLogger(__name__)


class EMSCADMachineLearningModel:
    def __init__(self):
        self.vectorizer = None
        self.metrics = None
        self.version = None
        path = os.getenv("JOB_GUARD_EMSCAD_MODEL")
        if not path:
            return
        try:
            artifact = json.loads(Path(path).read_text(encoding="utf-8"))
        except FileNotFoundError:
            logger.warning("Configured EMSCAD artifact is missing; ML scoring is unavailable.")
            return
        if artifact["schema"] != 1:
            raise ValueError("Unknown EMSCAD artifact schema")
        vocabulary, idf, weights = (artifact[key] for key in ("vocabulary", "idf", "weights"))
        if sorted(vocabulary.values()) != list(range(len(weights))) or len(idf) != len(weights):
            raise ValueError("Invalid EMSCAD artifact dimensions")
        self.intercept = float(artifact["intercept"])
        if not all(math.isfinite(value) for value in [*idf, *weights, self.intercept]):
            raise ValueError("Invalid EMSCAD artifact values")
        self.weights = weights
        self.vectorizer = TfidfVectorizer(vocabulary=vocabulary, ngram_range=(1, 2))
        self.vectorizer.idf_ = np.asarray(idf, dtype=float)
        self.metrics = artifact["metrics"]
        self.version = artifact["version"]

    def predict(self, text: str) -> dict:
        if self.vectorizer is None:
            return {"ml_score": 0, "available": False}
        logit = float(self.vectorizer.transform([text]).dot(self.weights)[0]) + self.intercept
        probability = 1 / (1 + math.exp(-max(-700, min(700, logit))))
        return {"ml_score": round(100 * probability), "available": True}


class TransformerLayer:
    def __init__(self):
        self.model = None
        path = os.getenv("JOB_GUARD_BERT_CHECKPOINT")
        if not path:
            return
        checkpoint = Path(path)
        if not checkpoint.is_dir() or not any(
            (checkpoint / name).is_file()
            for name in ("model.safetensors", "model.safetensors.index.json")
        ):
            logger.warning("Configured BERT weights are missing; transformer scoring is unavailable.")
            return
        from transformers import AutoModelForSequenceClassification, AutoTokenizer
        import torch

        positive_label = os.environ["JOB_GUARD_BERT_FRAUD_LABEL"]
        self.tokenizer = AutoTokenizer.from_pretrained(path, local_files_only=True, trust_remote_code=False)
        self.model = AutoModelForSequenceClassification.from_pretrained(
            path, local_files_only=True, trust_remote_code=False, use_safetensors=True,
        ).eval()
        if self.model.config.num_labels != 2 or positive_label not in self.model.config.label2id:
            raise ValueError("BERT requires a fine-tuned binary fraud checkpoint and its exact fraud label")
        self.positive_index = self.model.config.label2id[positive_label]
        self.max_length = min(512, self.model.config.max_position_embeddings)
        self.torch = torch

    def predict_safe(self, text: str, ml_score: int = 0, rule_score: int = 0) -> dict:
        if self.model is None:
            return {"bert_score": 0, "available": False}
        with self.torch.inference_mode():
            logits = self.model(**self.tokenizer(text, truncation=True, max_length=self.max_length, return_tensors="pt")).logits
            probability = logits.softmax(dim=-1)[0, self.positive_index].item()
        return {"bert_score": round(100 * probability), "available": True}
