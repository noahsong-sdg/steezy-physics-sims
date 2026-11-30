"""Controls for the declared continuation path and its thin equilibrium."""
import unittest
import numpy as np
from check_three_level_reference import populations,collision_edges,LINES
from check_three_level_continuation import thin_initial,depth_path,run_path,REQUESTED


class Continuation(unittest.TestCase):
    def test_thin_equilibrium_balances_all_levels(self):
        for theta in (1.,5.):
            for q in (.001,.1):
                p=populations(thin_initial(theta,q))[0]
                edges=collision_edges(theta,q)
                for u,l,a in LINES:
                    edges[u,l]+=a
                np.testing.assert_allclose(p@edges,p*edges.sum(axis=1),rtol=1e-12,atol=1e-18)

    def test_fixed_path_and_failure_stop(self):
        nodes=depth_path()
        self.assertEqual(nodes,sorted(set(nodes)))
        self.assertTrue(set(REQUESTED).issubset(nodes))
        self.assertLessEqual(max(b/a for a,b in zip(nodes,nodes[1:])),2)
        seen=[]
        def solver(tau,theta,q,initial_log_gaps):
            if seen:
                np.testing.assert_array_equal(initial_log_gaps,np.full(16,1.))
            return dict(tau=tau,passed=len(seen)==0,logGaps=np.full(16,1.).tolist())
        run_path(1.,.001,seen.append,solver)
        self.assertEqual(len(seen),2)
        self.assertFalse(seen[-1]['passed'])

    def test_previously_failed_unit_depth_from_thin_continuation(self):
        from check_three_level_reference import solve_case
        initial=thin_initial(1.,.001)
        for tau in depth_path():
            if tau>1:
                break
            result=solve_case(tau,1.,.001,initial_log_gaps=initial)
            self.assertTrue(result['passed'],result)
            initial=result['logGaps']


if __name__=='__main__':
    unittest.main()
