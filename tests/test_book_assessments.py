import sys
from pathlib import Path
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build_book_assessments import classify, build

class AssessmentTests(unittest.TestCase):
    def source(self,text,subjects=''):
        return {'url':'https://example.org/book','checkedAt':'2026-11-05','matchedTitle':'Test','matchedAuthor':'Auteur','description':text,'subjects':subjects,'fields':{},'conflicts':[]}

    def test_incidental_and_main_are_distinct_without_inventing_intensity(self):
        a=classify(self.source('Een jongen speelt voetbal op een vrije middag.'))
        b=classify(self.source('Een jongen speelt voetbal. Op de voetbalclub ontmoet hij vrienden.','Voetbal'))
        self.assertEqual(a['interests']['voetbal']['value'],'supporting')
        self.assertEqual(b['interests']['voetbal']['value'],'main')
        self.assertNotIn('difficulty',b['reading'])
        self.assertNotIn('themes',b)

    def test_other_books_in_author_biography_are_not_plot(self):
        a=classify(self.source('Daar schreef ze vele boeken in het Frans, waaronder detectives. Zij vertelt over de oorlog.','Tweede Wereldoorlog'))
        self.assertNotIn('criminaliteit',a['interests'])
        self.assertEqual(a['interests']['oorlog']['value'],'main')

    def test_only_explicit_reading_clues_and_distinct_age_advice(self):
        a=classify(self.source('Een verhaal met korte zinnen en eenvoudige woorden. Vanaf ca. 13 jaar.'))
        self.assertTrue(a['reading']['shortSentences']['value'])
        self.assertEqual(a['audience']['ageMin']['value'],13)
        self.assertNotIn('schoolLevels',a['audience'])
        self.assertNotIn('difficulty',a['reading'])
        b=classify(self.source('Geen korte zinnen. Vanaf ca. 12 jaar. Vanaf ca. 16 jaar.'))
        self.assertNotIn('shortSentences',b['reading'])
        self.assertNotIn('ageMin',b['audience'])
        self.assertTrue(b['conflicts'])

    def test_conflicting_language_and_broad_sf_shelf_are_not_accepted(self):
        s=self.source('Feyre keert terug naar het hof als een High Fae.','Science fiction')
        s['fields']['Taal']='Nederlands';s['conflicts']=[{'field':'language'}]
        a=classify(s)
        self.assertNotIn('language',a['facts'])
        self.assertNotIn('sciencefiction',a['interests'])

    def test_friend_request_is_not_friendship(self):
        a=classify(self.source('Een meisje krijgt op Facebook een vriendschapsverzoek.'))
        self.assertNotIn('vriendschap',a['interests'])

    def test_missing_source_cache_cannot_replace_existing_assessments(self):
        with self.assertRaises(ValueError):build(Path('/tmp/absent-book-source-cache'))

if __name__=='__main__':unittest.main()
