import unittest
from joint_operating import scenarios,compare,change_interface
from coolant import tube_flow
from test_engineering import case


class JointTests(unittest.TestCase):
    def test_declared_joint_inputs_keep_the_excluded_flow(self):
        rows=scenarios()
        self.assertEqual(len(rows),13)
        self.assertEqual(len(set(rows)),13)
        self.assertEqual(sum(r[2]==.05 for r in rows),4)
        self.assertEqual(sum(r[2]==.075 for r in rows),4)
        self.assertEqual(rows[0],('baseline',0.,.1,1.))

    def test_transitional_flow_remains_excluded(self):
        coolant=case()['coolant']
        with self.assertRaisesRegex(ValueError,'correlation domains'): tube_flow(coolant,.05)
        self.assertGreaterEqual(tube_flow(coolant,.075)['reynolds'],10000)

    def test_full_history_not_just_endpoint_controls_comparison(self):
        a=dict(timesS=[0,1,2],peakK=[293,500,300])
        b=dict(timesS=[0,1,2],peakK=[293,490,300])
        self.assertEqual(compare(a,b),10)
        with self.assertRaisesRegex(ValueError,'common source times'):
            compare(a,dict(timesS=[0,1,3],peakK=[293,490,300]))

    def test_interface_repartition_changes_only_the_boundary_source(self):
        source=dict(config=dict(depthCells=2,backingCells=2,filmThicknessM=2.,filmConductivityWMK=1.,
            backingThicknessM=8.,backingConductivityWMK=1.,contactResistanceM2KPerW=0.),
            history=[dict(cellDepositedPowerW=[3.,25.,12.,0.],assemblyHeatW=40.)])
        changed=change_interface(source,1.,2.)
        for actual,expected in zip(changed['history'][0]['cellDepositedPowerW'],[3.,10.,27.,0.]):
            self.assertAlmostEqual(actual,expected,places=12)
        self.assertEqual(source['history'][0]['cellDepositedPowerW'],[3.,25.,12.,0.])
        self.assertAlmostEqual(sum(changed['history'][0]['cellDepositedPowerW']),40.,places=12)
        source['history'][0]['cellDepositedPowerW'][-1]=1.
        with self.assertRaisesRegex(ValueError,'zero-range'): change_interface(source,1.,2.)


if __name__=='__main__': unittest.main()
