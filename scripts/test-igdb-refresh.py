#!/usr/bin/env python3
"""Offline tests for source matching and preservation."""
import copy,datetime,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from refresh_igdb import construct_overlays,key

class OverlayTest(unittest.TestCase):
    def test_exact_and_preservation(self):
        stamp=int(datetime.datetime(2001,3,7,tzinfo=datetime.timezone.utc).timestamp())
        modern=[{"slug":"good","title":"Title (2001)","year":2001,"platforms":["PC"]},
                {"slug":"bad","title":"Wrong","year":2001,"platforms":["PC"]},
                {"slug":"new","title":"Other","year":2001,"platforms":["PC"]},
                {"slug":"wrongplat","title":"Platform","year":2001,"platforms":["PC"]}]
        retro=[{"id":12,"platform":"gb"},{"id":12,"platform":"gbc"}]
        raw={"igdb":{"modern":{"good":{"id":1,"critics":[91,3]},"bad":{"id":2,"players":[88,7]},
                          "old":{"id":99,"players":[75,1]}},
                      "retro":{"12:gb":{"id":12,"players":[77,2]}},"date":"2026-12-21"},
             "steam":{"revision":"unchanged","modern":{"good":[1,99,1]}}}
        def row(id,platform,rating=80):
            return {"id":id,"rating":rating,"rating_count":5,"first_release_date":stamp,"platforms":[platform]}
        rows={key("Title"):[row(1,6)],key("Wrong"):[row(10,6)],
              key("Other"):[row(20,6),row(21,6)],key("Platform"):[row(30,48)]}
        retrows={12:{**row(12,33),"cover":{"image_id":"co123"},"genres":[{"name":"Puzzle"}]}}
        baseline=copy.deepcopy(raw)
        out,tags,covers,counts=construct_overlays(modern,retro,raw,{"old:snes":["Adventure"]},{"old:snes":"oldcover"},rows,retrows,"2026-12-25","a"*40)
        self.assertEqual(raw,baseline)
        self.assertEqual(out["steam"],baseline["steam"])
        self.assertEqual(out["igdb"]["modern"]["good"],{"id":1,"critics":[91,3],"players":[80,5]})
        self.assertEqual(out["igdb"]["modern"]["bad"],baseline["igdb"]["modern"]["bad"])
        self.assertNotIn("new",out["igdb"]["modern"])
        self.assertNotIn("wrongplat",out["igdb"]["modern"])
        self.assertIn("old",out["igdb"]["modern"])
        self.assertEqual(tags["12:gb"],["Puzzle"])
        self.assertEqual(covers["12:gb"],"co123")
        self.assertNotIn("12:gbc",tags)
        self.assertNotIn("12:gbc",covers)
        self.assertEqual(covers["old:snes"],"oldcover")
        self.assertEqual(counts["conflicts"],1)
    def test_duplicate_identity_rejected(self):
        x={"slug":"x","title":"x","year":2001,"platforms":["PC"]}
        with self.assertRaises(ValueError):
            construct_overlays([x,x],[],{"igdb":{"modern":{},"retro":{}},"steam":{}},{},{},{},{},"date","b"*40)

if __name__=="__main__":unittest.main()
