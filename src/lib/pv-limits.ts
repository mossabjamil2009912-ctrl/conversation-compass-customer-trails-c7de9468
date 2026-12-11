import type { PvLimits } from "./string-layout";

// Matched catalog electrical limits. An Isc value of zero means unpublished/unknown.
export const DEFAULT_PV_LIMITS: Record<string, PvLimits> = {
  "INV_DEYE_8K_1P": {
    "vdc": 500,
    "min": 150,
    "max": 425,
    "amps": [
      32,
      32
    ],
    "isc": [
      60,
      60
    ],
    "inputs": [
      2,
      2
    ]
  },
  "INV_DEYE_12K_1P": {
    "vdc": 500,
    "min": 150,
    "max": 425,
    "amps": [
      36,
      36,
      36
    ],
    "isc": [
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2
    ]
  },
  "INV_DEYE_16K_1P": {
    "vdc": 500,
    "min": 150,
    "max": 425,
    "amps": [
      36,
      36,
      36
    ],
    "isc": [
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2
    ]
  },
  "INV_DEYE_12K_3P": {
    "vdc": 800,
    "min": 200,
    "max": 650,
    "amps": [
      26,
      13
    ],
    "isc": [
      34,
      17
    ],
    "inputs": [
      2,
      1
    ]
  },
  "INV_DEYE_16K_3P": {
    "vdc": 800,
    "min": 160,
    "max": 650,
    "amps": [
      36,
      36
    ],
    "isc": [
      54,
      54
    ],
    "inputs": [
      2,
      2
    ]
  },
  "INV_DEYE_20K_3P": {
    "vdc": 800,
    "min": 160,
    "max": 650,
    "amps": [
      36,
      36
    ],
    "isc": [
      54,
      54
    ],
    "inputs": [
      2,
      2
    ]
  },
  "INV_DEYE_30K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      36,
      36,
      36
    ],
    "isc": [
      55,
      55,
      55
    ],
    "inputs": [
      2,
      2,
      2
    ]
  },
  "INV_DEYE_50K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      36,
      36,
      36,
      36
    ],
    "isc": [
      55,
      55,
      55,
      55
    ],
    "inputs": [
      2,
      2,
      2,
      2
    ]
  },
  "INV_DEYE_80K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      36,
      36,
      36,
      36,
      36,
      36
    ],
    "isc": [
      54,
      54,
      54,
      54,
      54,
      54
    ],
    "inputs": [
      2,
      2,
      2,
      2,
      2,
      2
    ]
  },
  "INV_DEYE_125K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42
    ],
    "isc": [
      63,
      63,
      63,
      63,
      63,
      63,
      63,
      63,
      63,
      63
    ],
    "inputs": [
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2
    ]
  },
  "INV_SOLIS_30K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      40,
      40,
      40
    ],
    "isc": [
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2
    ]
  },
  "INV_SOLIS_50K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 850,
    "amps": [
      40,
      40,
      40,
      40
    ],
    "isc": [
      60,
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2,
      2
    ]
  },
  "INV_SOLIS_80K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 950,
    "amps": [
      40,
      40,
      40,
      40,
      40,
      40,
      40,
      40,
      40,
      40
    ],
    "isc": [
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2
    ]
  },
  "INV_SOLIS_125K_3P_HV": {
    "vdc": 1000,
    "min": 150,
    "max": 950,
    "amps": [
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42,
      42
    ],
    "isc": [
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60,
      60
    ],
    "inputs": [
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2,
      2
    ]
  },
  "INV_LIPOWER_1_6K": {
    "vdc": 500,
    "min": 30,
    "max": 500,
    "amps": [
      14
    ],
    "isc": [
      0
    ],
    "inputs": [
      1
    ]
  },
  "INV_LIPOWER_6_2K": {
    "vdc": 500,
    "min": 60,
    "max": 500,
    "amps": [
      27
    ],
    "isc": [
      0
    ],
    "inputs": [
      1
    ]
  }
};
