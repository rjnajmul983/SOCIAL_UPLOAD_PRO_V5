import unittest
from src.publish.publish import publishing_allowed

class PublishingControlTests(unittest.TestCase):
    def test_scheduled_requires_both_cloud_and_repository_switches(self):
        self.assertTrue(publishing_allowed("schedule", False, True, True))
        self.assertFalse(publishing_allowed("schedule", False, False, True))
        self.assertFalse(publishing_allowed("schedule", False, True, False))

    def test_manual_publish_requires_explicit_request_and_cloud_switch(self):
        self.assertTrue(publishing_allowed("workflow_dispatch", True, True, False))
        self.assertFalse(publishing_allowed("workflow_dispatch", False, True, True))
        self.assertFalse(publishing_allowed("workflow_dispatch", True, False, True))

if __name__ == "__main__":
    unittest.main()
