import unittest

from fastapi.testclient import TestClient

from app.main import app
from app.api.v1.rag import _build_prompt


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_status_endpoint_reports_backend_readiness(self):
        response = self.client.get("/api/rag")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertIsInstance(response.json()["knowledgeBaseConnected"], bool)
        self.assertIsInstance(response.json()["geminiConfigured"], bool)

    def test_invalid_query_is_rejected_before_model_access(self):
        response = self.client.post("/api/rag", json={"query": "   "})
        self.assertEqual(response.status_code, 400)
        self.assertIn("4,000 characters", response.json()["error"])

    def test_health_endpoint_is_available(self):
        response = self.client.get("/api/v1/health")
        self.assertEqual(response.status_code, 200)
        self.assertIn(response.json()["status"], {"healthy", "degraded"})

    def test_both_answer_modes_use_plain_direct_language(self):
        for grounded in (False, True):
            with self.subTest(grounded=grounded):
                prompt = _build_prompt("How does this work?", "", [], grounded)
                self.assertIn("clear, everyday language", prompt)
                self.assertIn("Start with the answer", prompt)
                self.assertIn("Avoid greetings", prompt)
        grounded_prompt = _build_prompt("Question", "", [{"source": "Act", "text": "Passage"}], True)
        general_prompt = _build_prompt("Question", "", [], False)
        self.assertIn("Cite sources with bracket numbers", grounded_prompt)
        self.assertIn("never imply the answer is source-checked", general_prompt)


if __name__ == "__main__":
    unittest.main()
