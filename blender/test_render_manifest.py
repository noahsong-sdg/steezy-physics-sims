import unittest
from render_manifest import merge_assets


class RenderManifestTest(unittest.TestCase):
    def test_subset_keeps_unrendered_assets_and_reviewed_copy(self):
        old={'beam-target':dict(model='/models/beam-target.glb',modelCamera={'fitScale':.86},image='old.webp',png='old.png',title='Reviewed title',
            caption='Measured geometry is unavailable.',hotspots=[{'id':'target','xPct':12}]),
            'blanket':dict(image='blanket.webp',caption='Separate model.')}
        current={'beam-target':dict(image='new.webp',png='new.png',title='Recipe title',
            caption='Recipe description',hotspots=[{'id':'target','xPct':34}])}
        result=merge_assets(old,current)
        self.assertEqual(result['blanket'],old['blanket'])
        self.assertEqual(result['beam-target']['caption'],old['beam-target']['caption'])
        self.assertEqual(result['beam-target']['title'],'Reviewed title')
        self.assertEqual(result['beam-target']['model'],'/models/beam-target.glb')
        self.assertEqual(result['beam-target']['modelCamera'],{'fitScale':.86})
        self.assertEqual(result['beam-target']['image'],'new.webp')
        self.assertEqual(result['beam-target']['hotspots'],current['beam-target']['hotspots'])
        self.assertEqual(old['beam-target']['image'],'old.webp')

    def test_reviewed_component_label_survives_camera_projection(self):
        old={'beam':dict(hotspots=[dict(id='target',label='Reviewed layer',xPct=10)])}
        new={'beam':dict(image='new.webp',png='new.png',hotspots=[dict(id='target',label='Recipe label',xPct=25)])}
        result=merge_assets(old,new)
        self.assertEqual(result['beam']['hotspots'][0],dict(id='target',label='Reviewed layer',xPct=25))

    def test_fresh_output_accepts_new_asset_without_shared_state(self):
        current={'new':dict(image='new.webp',png='new.png',caption='Concept',hotspots=[])}
        result=merge_assets({},current)
        self.assertEqual(result,current)
        result['new']['hotspots'].append({'id':'test'})
        self.assertEqual(current['new']['hotspots'],[])


if __name__=='__main__':unittest.main()
