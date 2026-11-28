import json
import unittest
from window_control import comparison


class WindowControlTests(unittest.TestCase):
    def test_native_numpy_comparison_flags_serialize_as_json_booleans(self):
        rows=[dict(mean=1.,standardError=.01),dict(mean=1.01,standardError=.01),dict(mean=2.,standardError=.01)]
        result=json.loads(json.dumps(comparison(rows)))
        self.assertIs(result['records'][1]['fiveSEConsistencyPassed'],True)
        self.assertIs(result['records'][2]['fiveSEConsistencyPassed'],False)


if __name__=='__main__':unittest.main()
