import unittest

from examples.sep_domain import normalize_home_domain


class SepDomainTests(unittest.TestCase):
    def test_normalizes_case_trailing_dot_and_idna(self):
        self.assertEqual(normalize_home_domain("Anchor.TEST."), "anchor.test")
        self.assertEqual(normalize_home_domain("bücher.example"), "xn--bcher-kva.example")

    def test_rejects_url_syntax_ports_and_invalid_dns_labels(self):
        invalid = (
            "", " ", "https://anchor.test", "anchor.test/path",
            "user@anchor.test", "anchor.test:8443", "anchor..test",
            "_anchor.test", "-anchor.test", "anchor-.test",
            "anchor.test..", "anchor test",
        )
        for domain in invalid:
            with self.subTest(domain=domain), self.assertRaises(ValueError):
                normalize_home_domain(domain)

    def test_rejects_overlong_domains_and_labels(self):
        with self.assertRaises(ValueError):
            normalize_home_domain("a" * 64 + ".test")
        with self.assertRaises(ValueError):
            normalize_home_domain(".".join(["a" * 63] * 4))


if __name__ == "__main__":
    unittest.main()
