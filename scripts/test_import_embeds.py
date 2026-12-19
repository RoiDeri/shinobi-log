import unittest
from import_embeds import encode_url, normalize_source, source_title_matches, video_title_matches, provider_id

class ImportTests(unittest.TestCase):
    def test_drive_resource_key_preserves_provider_identity(self):
        base = "https://drive.google.com/file/d/abc_123/preview"
        self.assertEqual(provider_id(base + "?resourcekey=0-Key_123"), ("drive", "abc_123"))
        self.assertEqual(provider_id(base), provider_id(base + "?resourcekey=0-Key_123"))
        self.assertIsNone(provider_id(base + "?resourcekey=x&other=y"))
        self.assertIsNone(provider_id("https://drive.google.com.evil.example/file/d/abc_123/preview"))
    def test_hebrew_url_encoding(self):
        raw = "https://shippuden.co.il/נארוטו-סרט-1-נסיכת-השלג/"
        encoded = encode_url(raw)
        encoded.encode("ascii")
        self.assertEqual(normalize_source(raw), normalize_source(encoded))
        self.assertEqual(encoded, encode_url(encoded))
    def test_confirmed_filename_variants(self):
        cases = [
          (["naruto-14"], "נארוטו פרק 14.mp4"),
          (["naruto-30"], "Naruto_030_The_Sharingan_Revived_Dragon_Flame_Jutsu!_480P_Shippuden.mp4"),
          (["naruto-107"], "[Naruto-il.co.il]Naruto - 107 - The Battle Begins - Naruto vs Sasuke(960p).mp4"),
          (["naruto-220"], "[shippuden.co.il]Naruto episode 220.mp4"),
          (["shippuden-2"], "נארוטו שיפודן פרק 2.mp4"),
          (["shippuden-76","shippuden-77"], "נארוטו שיפודן פרק 76-77.mp4"),
          (["shippuden-57","shippuden-58","shippuden-59"], "Naruto Shippuden 57-58-59.mp4"),
          (["shippuden-490"], "490.mkv - Google Drive"),
          (["shippuden-500"], "[Shippuden-IL] Naruto Shippuden - 500 -The Message.mp4"),
          (["movie-4"], "[Shippuden.co.il] Naruto Shippuden - Movie 1.avi - Google Drive"),
          (["movie-11"], "Naruto Shippuden - Movie 8 - Boruto.mkv - Google Drive"),
          (["movie-1"], "נארוטו סרט 1 - נסיכת השלג.mp4"),
          (["movie-8"], "[Shippuden.co.il] Naruto Shippuuden - The Movie 5 - Blood.webm - Google Drive"),
          (["shippuden-430"], "עותק של עותק של עותק של shippuden.co.il (430).mkv - Google Drive"),
          (["shippuden-441"], "עותק של [Shippuden.co.il] Naruto Shipuden - 441.mkv - Google Drive"),
          (["shippuden-461"], "עותק של עותק של [NS-IL] 461 HD.mkv - Google Drive"),
          (["shippuden-476"], "[NS-IL] 476 [1080p].mkv - Google Drive"),
        ]
        for ids,title in cases:
            with self.subTest(ids=ids,title=title):
                self.assertTrue(video_title_matches(ids,title))
    def test_wrong_title_rejected(self):
        cases = [
          (["naruto-14"], "Naruto 140.mp4"),
          (["naruto-14"], "Naruto Shippuden 14.mp4"),
          (["naruto-14"], "Naruto 14-15.mp4"),
          (["shippuden-6"], "Naruto Shippuden 6-7.mp4"),
          (["shippuden-6","shippuden-7"], "Naruto Shippuden 6-8.mp4"),
          (["shippuden-49"], "490.mkv - Google Drive"),
          (["shippuden-490"], "Sign in - Google Drive"),
          (["shippuden-423"], "shippuden.co.il.mkv - Google Drive"),
          (["shippuden-430"], "shippuden.co.il (431).mkv - Google Drive"),
          (["shippuden-451"], "עותק של NS.mkv - Google Drive"),
          (["movie-4"], "Naruto Shippuden - Movie 2.mp4"),
          (["movie-1"], "Naruto Shippuden Movie 1.mp4"),
          (["movie-2"], "Naruto - Movie 1 - Legend of the Stone of Gelel.mp4"),
        ]
        for ids,title in cases:
            with self.subTest(ids=ids,title=title):
                self.assertFalse(video_title_matches(ids,title))
    def test_exact_source_title(self):
        self.assertTrue(source_title_matches(["movie-1"], "נארוטו סרט 1 – נסיכת השלג | שיפודן ישראל"))
        self.assertFalse(source_title_matches(["movie-1"], "נארוטו שיפודן סרט 1 | שיפודן ישראל"))
        self.assertTrue(source_title_matches(["shippuden-76","shippuden-77"], "נארוטו שיפודן פרקים 76-77 | שיפודן ישראל"))
        self.assertFalse(source_title_matches(["shippuden-76"], "נארוטו שיפודן פרקים 76-77 | שיפודן ישראל"))

if __name__ == "__main__":
    unittest.main()

