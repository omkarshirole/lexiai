import contextlib
import hashlib
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import ingest_knowledge


class FakeModels:
    def __init__(self):
        self.batch_sizes = []

    def embed_content(self, *, model, contents, config):
        self.batch_sizes.append(len(contents))
        return SimpleNamespace(
            embeddings=[SimpleNamespace(values=[float(i)] * 384) for i, _ in enumerate(contents)]
        )


class FakeIndex:
    def __init__(self):
        self.upserts = []

    def upsert(self, *, vectors, namespace):
        self.upserts.append((vectors, namespace))


class IngestKnowledgeTests(unittest.TestCase):
    def test_chunk_text_normalizes_newlines_trims_and_preserves_unicode(self):
        self.assertEqual(
            ingest_knowledge.chunk_text("  café\r\nनमस्ते  ", size=4, overlap=1),
            ["café", "é\nनम", "मस्त", "ते"],
        )

    def test_main_batches_embeddings_and_vector_upserts_with_stable_ids(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            source = root / "act.md"
            text = "Section α. " * 12_000
            source.write_text(text, encoding="utf-8")

            models = FakeModels()
            index = FakeIndex()
            fake_client = SimpleNamespace(models=models)
            fake_pinecone = SimpleNamespace(Index=lambda name: index)
            env = {
                "GEMINI_API_KEY": "test-key",
                "PINECONE_API_KEY": "test-key",
                "PINECONE_INDEX_NAME": "test-index",
                "PUBLIC_PINECONE_NAMESPACE": "test",
            }
            output = io.StringIO()

            with (
                patch.dict(os.environ, env),
                patch.object(sys, "argv", ["ingest_knowledge.py", str(root)]),
                patch.object(ingest_knowledge.genai, "Client", return_value=fake_client),
                patch.object(ingest_knowledge, "Pinecone", return_value=fake_pinecone),
                contextlib.redirect_stdout(output),
            ):
                ingest_knowledge.main()

            expected_chunks = ingest_knowledge.chunk_text(text)
            vectors = [vector for batch, namespace in index.upserts for vector in batch]
            self.assertEqual(models.batch_sizes, [32, 32, len(expected_chunks) - 64])
            self.assertEqual([len(batch) for batch, _ in index.upserts], models.batch_sizes)
            self.assertTrue(all(namespace == "test" for _, namespace in index.upserts))
            self.assertEqual(len(vectors), len(expected_chunks))
            self.assertEqual(vectors[0]["metadata"]["text"], expected_chunks[0])
            self.assertEqual(
                vectors[-1]["id"],
                hashlib.sha256(f"act.md:{len(expected_chunks) - 1}".encode()).hexdigest(),
            )
            self.assertIn(f"Indexed {len(expected_chunks)} passages.", output.getvalue())


if __name__ == "__main__":
    unittest.main()
