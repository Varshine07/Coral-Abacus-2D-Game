(function (root) {
  'use strict';

  const { AbacusNode } = (typeof module !== 'undefined' && module.exports)
    ? require('./abacus')
    : root.CoralAbacus;
  const { Sentry } = (typeof module !== 'undefined' && module.exports)
    ? require('./sentryAI')
    : root.CoralAbacus;
  const { TideBarrier } = (typeof module !== 'undefined' && module.exports)
    ? require('./tideBarrier')
    : root.CoralAbacus;

  const LEVEL_CONFIGS = [
    {
      id: 1,
      name: 'The Quiet Reef',
      difficulty: 'Easy',
      musicTrack: 'level_1',
      timeLimit: null,
      description: 'An ancient sunlit coral garden. Learn to operate the Atoll-Current Abacus and restore balance to two serene reef nodes.',
      tutorialSteps: [
        'Use A / D or Arrow Keys to walk to the glowing Garden Abacus, then press E (or click it) to open.',
        'Slide beads to the right (glowing side) so each column Current Sum matches its Target Sum.',
        'Climb the glowing coral ladder on the right with W / Up Arrow to reach the Sanctuary Abacus!'
      ],
      theme: {
        skyTop: '#072a4f',
        skyBottom: '#0b4a6f',
        rayColor: 'rgba(103, 232, 249, 0.14)',
        stoneFill: '#123e66',
        stoneBorder: '#38f9d7',
        coralColors: ['#22d3ee', '#c084fc', '#fbbf24'],
        style: 'garden'
      },
      playerSpawn: { x: 96, y: 570 },
      platforms: [
        { x: 0, y: 636, w: 1280, h: 84 },
        { x: 740, y: 480, w: 460, h: 28 },
        { x: 240, y: 480, w: 260, h: 24, oneWay: true }
      ],
      ladders: [
        { x: 760, y: 480, w: 44, h: 156 },
        { x: 350, y: 480, w: 44, h: 156 }
      ],
      hidingAreas: [
        { x: 560, y: 540, w: 80, h: 96 }
      ],
      noisyZones: [],
      currents: [],
      barriers: [],
      sentries: [],
      abacusNodes: [
        {
          id: 'l1_n1',
          name: 'Garden Node',
          x: 240,
          y: 562,
          columns: [
            { label: 'FLOW', target: 5, rails: [[2], [3], [1]] },
            { label: 'TIDE', target: 6, rails: [[2, 2], [4]] }
          ]
        },
        {
          id: 'l1_n2',
          name: 'Sanctuary Node',
          x: 960,
          y: 406,
          columns: [
            { label: 'CORAL', target: 7, rails: [[1, 1], [3], [4]] },
            { label: 'LIGHT', target: 9, rails: [[2], [3], [4]] }
          ]
        }
      ]
    },
    {
      id: 2,
      name: 'The Sentry Walk',
      difficulty: 'Medium',
      musicTrack: 'level_2',
      timeLimit: null,
      description: 'Sound-sensitive Nautilus Sentries patrol this two-tier walkway. Hide in kelp alcoves with SPACE and mind your noise!',
      tutorialSteps: [
        'Hold S or SPACE inside glowing kelp alcoves to hide from patrolling sentries.',
        'Wait for calcifying amber tide barriers to retract before crossing, and drag beads gently!'
      ],
      theme: {
        skyTop: '#051e3e',
        skyBottom: '#0a3359',
        rayColor: 'rgba(56, 249, 215, 0.1)',
        stoneFill: '#0f2d52',
        stoneBorder: '#22d3ee',
        coralColors: ['#34d399', '#38bdf8', '#f59e0b'],
        style: 'walkway'
      },
      playerSpawn: { x: 64, y: 570 },
      platforms: [
        { x: 0, y: 636, w: 1280, h: 84 },
        { x: 60, y: 460, w: 500, h: 26 },
        { x: 720, y: 460, w: 500, h: 26 },
        { x: 520, y: 310, w: 240, h: 22, oneWay: true }
      ],
      ladders: [
        { x: 250, y: 460, w: 44, h: 176 },
        { x: 980, y: 460, w: 44, h: 176 },
        { x: 530, y: 310, w: 42, h: 150 },
        { x: 710, y: 310, w: 42, h: 150 }
      ],
      hidingAreas: [
        { x: 150, y: 540, w: 78, h: 96 },
        { x: 600, y: 540, w: 84, h: 96 },
        { x: 1080, y: 540, w: 78, h: 96 },
        { x: 350, y: 368, w: 76, h: 92 }
      ],
      noisyZones: [],
      currents: [],
      barriers: [
        { id: 'l2_b1', x: 480, y: 526, w: 28, h: 110, openDuration: 3.6, warnDuration: 1.6, closedDuration: 2.5, phaseOffset: 0 },
        { id: 'l2_b2', x: 780, y: 526, w: 28, h: 110, openDuration: 3.6, warnDuration: 1.6, closedDuration: 2.5, phaseOffset: 3.8 }
      ],
      sentries: [
        {
          id: 'l2_s1',
          waypoints: [{ x: 310, y: 590 }, { x: 920, y: 590 }],
          patrolSpeed: 76,
          alertSpeed: 142,
          visionRange: 215,
          hearingRange: 245,
          sensitivity: 1.0
        },
        {
          id: 'l2_s2',
          waypoints: [{ x: 760, y: 414 }, { x: 1020, y: 414 }],
          patrolSpeed: 68,
          alertSpeed: 135,
          visionRange: 195,
          hearingRange: 230,
          sensitivity: 0.95
        }
      ],
      abacusNodes: [
        {
          id: 'l2_n1',
          name: 'West Walk Node',
          x: 110,
          y: 386,
          columns: [
            { label: 'SURGE', target: 6, rails: [[2], [3], [4]] },
            { label: 'EDDY', target: 9, rails: [[1], [4], [5]] },
            { label: 'CREST', target: 8, rails: [[3], [2], [5]] }
          ]
        },
        {
          id: 'l2_n2',
          name: 'East Walk Node',
          x: 1100,
          y: 386,
          columns: [
            { label: 'DRIFT', target: 5, rails: [[3], [4], [2]] },
            { label: 'DEPTH', target: 10, rails: [[2, 2], [5], [3]] },
            { label: 'CHIME', target: 7, rails: [[1], [3], [6]] }
          ]
        }
      ]
    },
    {
      id: 3,
      name: 'The Shifting Shelves',
      difficulty: 'Medium-Hard',
      musicTrack: 'level_3',
      timeLimit: null,
      description: 'Three interconnected abacus shelves linked by surging ocean currents. Balance the lower shelves first to unlock the Crown Node!',
      tutorialSteps: [
        'Periodic ocean current streams boost movement across gaps. Balance Lower and Mid Nodes to unlock the Crown Reef Node.'
      ],
      theme: {
        skyTop: '#041f42',
        skyBottom: '#0c456e',
        rayColor: 'rgba(129, 140, 248, 0.13)',
        stoneFill: '#10375e',
        stoneBorder: '#34d399',
        coralColors: ['#06b6d4', '#818cf8', '#34d399'],
        style: 'shelves'
      },
      playerSpawn: { x: 64, y: 570 },
      platforms: [
        { x: 0, y: 636, w: 1280, h: 84 },
        { x: 40, y: 450, w: 380, h: 24 },
        { x: 470, y: 450, w: 340, h: 24 },
        { x: 860, y: 450, w: 380, h: 24 },
        { x: 260, y: 290, w: 320, h: 24 },
        { x: 820, y: 290, w: 380, h: 24 }
      ],
      ladders: [
        { x: 320, y: 450, w: 44, h: 186 },
        { x: 910, y: 450, w: 44, h: 186 },
        { x: 490, y: 290, w: 44, h: 160 },
        { x: 850, y: 290, w: 44, h: 160 }
      ],
      hidingAreas: [
        { x: 430, y: 540, w: 84, h: 96 },
        { x: 770, y: 540, w: 84, h: 96 },
        { x: 980, y: 358, w: 80, h: 92 },
        { x: 310, y: 198, w: 78, h: 92 }
      ],
      noisyZones: [],
      currents: [
        { id: 'c3_1', x: 405, y: 370, w: 90, h: 80, vx: 135, vy: -15, cycleOn: 4.5, cycleOff: 3.0, phaseOffset: 0 },
        { id: 'c3_2', x: 570, y: 210, w: 260, h: 80, vx: 145, vy: -18, cycleOn: 4.5, cycleOff: 3.0, phaseOffset: 1.5 }
      ],
      barriers: [
        { id: 'l3_b1', x: 615, y: 526, w: 28, h: 110, openDuration: 3.2, warnDuration: 1.5, closedDuration: 2.6, phaseOffset: 0 },
        { id: 'l3_b2', x: 780, y: 340, w: 28, h: 110, openDuration: 3.0, warnDuration: 1.5, closedDuration: 2.6, phaseOffset: 2.5 },
        { id: 'l3_b3', x: 960, y: 180, w: 28, h: 110, openDuration: 3.4, warnDuration: 1.4, closedDuration: 2.4, phaseOffset: 1.2 }
      ],
      sentries: [
        {
          id: 'l3_s1',
          waypoints: [{ x: 260, y: 590 }, { x: 1060, y: 590 }],
          patrolSpeed: 84,
          alertSpeed: 150,
          visionRange: 225,
          hearingRange: 255,
          sensitivity: 1.05
        },
        {
          id: 'l3_s2',
          waypoints: [{ x: 480, y: 404 }, { x: 740, y: 404 }],
          patrolSpeed: 72,
          alertSpeed: 140,
          visionRange: 200,
          hearingRange: 240,
          sensitivity: 1.0
        }
      ],
      abacusNodes: [
        {
          id: 'l3_n1',
          name: 'Lower Shelf Node',
          x: 150,
          y: 562,
          columns: [
            { label: 'NORTH', target: 9, rails: [[2], [4], [5]] },
            { label: 'EAST', target: 8, rails: [[3, 3], [2], [4]] },
            { label: 'STREAM', target: 7, rails: [[1], [5], [6]] }
          ]
        },
        {
          id: 'l3_n2',
          name: 'Mid Bridge Node',
          x: 610,
          y: 376,
          columns: [
            { label: 'SHELF', target: 9, rails: [[3], [5], [4]] },
            { label: 'FLUX', target: 11, rails: [[2], [6], [3, 3]] },
            { label: 'GATE', target: 7, rails: [[4], [5], [2]] }
          ]
        },
        {
          id: 'l3_n3',
          name: 'Crown Reef Node',
          x: 1060,
          y: 216,
          requiresSolvedIds: ['l3_n1', 'l3_n2'],
          columns: [
            { label: 'ATOLL', target: 12, rails: [[2], [5], [4], [3]] },
            { label: 'TIDE', target: 10, rails: [[3], [6], [4]] },
            { label: 'CROWN', target: 13, rails: [[1], [5], [7], [4]] }
          ]
        }
      ]
    },
    {
      id: 4,
      name: 'The Echoing Abyss',
      difficulty: 'Hard',
      musicTrack: 'level_4',
      timeLimit: null,
      description: 'A deep-sea ruin where amber shell floors amplify footsteps and negative counter-beads offset positive sums.',
      tutorialSteps: [
        'Crouch (S or SPACE) across glowing amber shell zones to stay silent! Watch for negative (-2, -3) counter-beads.'
      ],
      theme: {
        skyTop: '#020b1f',
        skyBottom: '#081b3d',
        rayColor: 'rgba(192, 132, 252, 0.1)',
        stoneFill: '#0b1e3d',
        stoneBorder: '#c084fc',
        coralColors: ['#c084fc', '#2dd4bf', '#fb7185'],
        style: 'abyss'
      },
      playerSpawn: { x: 615, y: 570 },
      platforms: [
        { x: 0, y: 636, w: 1280, h: 84 },
        { x: 60, y: 470, w: 340, h: 24 },
        { x: 880, y: 470, w: 340, h: 24 },
        { x: 180, y: 310, w: 360, h: 24 },
        { x: 740, y: 310, w: 360, h: 24 },
        { x: 510, y: 400, w: 260, h: 22, oneWay: true }
      ],
      ladders: [
        { x: 240, y: 470, w: 44, h: 166 },
        { x: 990, y: 470, w: 44, h: 166 },
        { x: 320, y: 310, w: 44, h: 160 },
        { x: 910, y: 310, w: 44, h: 160 }
      ],
      hidingAreas: [
        { x: 510, y: 540, w: 80, h: 96 },
        { x: 700, y: 540, w: 80, h: 96 },
        { x: 100, y: 378, w: 78, h: 92 },
        { x: 1090, y: 378, w: 78, h: 92 }
      ],
      noisyZones: [
        { x: 290, y: 620, w: 180, h: 16 },
        { x: 800, y: 620, w: 180, h: 16 },
        { x: 400, y: 294, w: 130, h: 16 },
        { x: 750, y: 294, w: 130, h: 16 }
      ],
      currents: [],
      barriers: [
        { id: 'l4_b1', x: 380, y: 526, w: 28, h: 110, openDuration: 2.8, warnDuration: 1.5, closedDuration: 2.6, phaseOffset: 0 },
        { id: 'l4_b2', x: 870, y: 526, w: 28, h: 110, openDuration: 2.8, warnDuration: 1.5, closedDuration: 2.6, phaseOffset: 3.1 },
        { id: 'l4_b3', x: 460, y: 200, w: 28, h: 110, openDuration: 3.0, warnDuration: 1.4, closedDuration: 2.4, phaseOffset: 1.5 }
      ],
      sentries: [
        {
          id: 'l4_s1',
          waypoints: [{ x: 160, y: 590 }, { x: 560, y: 590 }],
          patrolSpeed: 88,
          alertSpeed: 154,
          visionRange: 230,
          hearingRange: 280,
          sensitivity: 1.15
        },
        {
          id: 'l4_s2',
          waypoints: [{ x: 700, y: 590 }, { x: 1080, y: 590 }],
          patrolSpeed: 90,
          alertSpeed: 154,
          visionRange: 230,
          hearingRange: 280,
          sensitivity: 1.15
        },
        {
          id: 'l4_s3',
          waypoints: [{ x: 220, y: 264 }, { x: 490, y: 264 }],
          patrolSpeed: 76,
          alertSpeed: 145,
          visionRange: 210,
          hearingRange: 270,
          sensitivity: 1.1
        }
      ],
      abacusNodes: [
        {
          id: 'l4_n1',
          name: 'Abyss West',
          x: 100,
          y: 562,
          noisyMechanism: true,
          columns: [
            { label: 'SILENCE', target: 6, rails: [[4], [5], [3], [-2]], resonantRails: [0] },
            { label: 'ECHO', target: 8, rails: [[6], [3], [2], [-3]] },
            { label: 'PULSE', target: 7, rails: [[5], [4], [-2]] }
          ]
        },
        {
          id: 'l4_n2',
          name: 'West Trench',
          x: 200,
          y: 236,
          columns: [
            { label: 'TRENCH', target: 8, rails: [[7], [2], [4], [-3]] },
            { label: 'RIFT', target: 10, rails: [[5], [6], [1], [-2]] },
            { label: 'GLOW', target: 7, rails: [[3], [8], [-4]], resonantRails: [1] }
          ]
        },
        {
          id: 'l4_n3',
          name: 'East Cavern',
          x: 980,
          y: 236,
          columns: [
            { label: 'SHADOW', target: 10, rails: [[4], [7], [2], [-3]] },
            { label: 'SONAR', target: 9, rails: [[6], [5], [-2]] },
            { label: 'ABYSS', target: 12, rails: [[8], [3], [5], [-4]], resonantRails: [0] }
          ]
        },
        {
          id: 'l4_n4',
          name: 'Abyssal Core',
          x: 1120,
          y: 562,
          noisyMechanism: true,
          columns: [
            { label: 'CHORD', target: 12, rails: [[5], [6], [4], [-3]] },
            { label: 'DEEP', target: 9, rails: [[7], [4], [3], [-2]] },
            { label: 'SEAL', target: 10, rails: [[9], [2], [4], [-5]] }
          ]
        }
      ]
    },
    {
      id: 5,
      name: 'The Final Ledger',
      difficulty: 'Very Hard',
      musicTrack: 'level_5',
      timeLimit: 240,
      description: 'The Grand Central Reef Sanctum. Balance the four outer Pillar Nodes to unseal and synchronize the Final Master Ledger before time locks!',
      tutorialSteps: [
        'Balance all 4 outer Pillar Nodes (+25s stability each!) to unseal the Central Final Ledger.'
      ],
      theme: {
        skyTop: '#04142e',
        skyBottom: '#0b2c59',
        rayColor: 'rgba(251, 191, 36, 0.14)',
        stoneFill: '#122f59',
        stoneBorder: '#fbbf24',
        coralColors: ['#fbbf24', '#38f9d7', '#e879f9'],
        style: 'sanctum'
      },
      playerSpawn: { x: 620, y: 570 },
      platforms: [
        { x: 0, y: 636, w: 1280, h: 84 },
        { x: 40, y: 470, w: 360, h: 24 },
        { x: 880, y: 470, w: 360, h: 24 },
        { x: 440, y: 350, w: 400, h: 26 },
        { x: 60, y: 300, w: 320, h: 24 },
        { x: 900, y: 300, w: 320, h: 24 }
      ],
      ladders: [
        { x: 240, y: 470, w: 44, h: 166 },
        { x: 990, y: 470, w: 44, h: 166 },
        { x: 260, y: 300, w: 44, h: 170 },
        { x: 970, y: 300, w: 44, h: 170 },
        { x: 460, y: 350, w: 44, h: 286 },
        { x: 776, y: 350, w: 44, h: 286 }
      ],
      hidingAreas: [
        { x: 520, y: 540, w: 80, h: 96 },
        { x: 680, y: 540, w: 80, h: 96 },
        { x: 100, y: 378, w: 78, h: 92 },
        { x: 1100, y: 378, w: 78, h: 92 },
        { x: 542, y: 258, w: 60, h: 92 }
      ],
      noisyZones: [
        { x: 320, y: 620, w: 150, h: 16 },
        { x: 810, y: 620, w: 150, h: 16 }
      ],
      currents: [
        { id: 'c5_1', x: 375, y: 220, w: 95, h: 85, vx: 130, vy: -10, cycleOn: 4.0, cycleOff: 3.0, phaseOffset: 0 },
        { id: 'c5_2', x: 815, y: 220, w: 95, h: 85, vx: -130, vy: -10, cycleOn: 4.0, cycleOff: 3.0, phaseOffset: 1.5 }
      ],
      barriers: [
        { id: 'l5_b1', x: 380, y: 526, w: 28, h: 110, openDuration: 2.7, warnDuration: 1.5, closedDuration: 2.5, phaseOffset: 0 },
        { id: 'l5_b2', x: 870, y: 526, w: 28, h: 110, openDuration: 2.7, warnDuration: 1.5, closedDuration: 2.5, phaseOffset: 2.9 },
        { id: 'l5_b3', x: 508, y: 240, w: 28, h: 110, openDuration: 3.0, warnDuration: 1.4, closedDuration: 2.3, phaseOffset: 1.4 },
        { id: 'l5_b4', x: 694, y: 240, w: 28, h: 110, openDuration: 3.0, warnDuration: 1.4, closedDuration: 2.3, phaseOffset: 4.0 }
      ],
      sentries: [
        {
          id: 'l5_s1',
          waypoints: [{ x: 160, y: 590 }, { x: 560, y: 590 }],
          patrolSpeed: 94,
          alertSpeed: 158,
          visionRange: 235,
          hearingRange: 285,
          sensitivity: 1.18
        },
        {
          id: 'l5_s2',
          waypoints: [{ x: 700, y: 590 }, { x: 1080, y: 590 }],
          patrolSpeed: 94,
          alertSpeed: 158,
          visionRange: 235,
          hearingRange: 285,
          sensitivity: 1.18
        },
        {
          id: 'l5_s3',
          waypoints: [{ x: 110, y: 424 }, { x: 340, y: 424 }],
          patrolSpeed: 76,
          alertSpeed: 145,
          visionRange: 195,
          hearingRange: 250,
          sensitivity: 1.1
        },
        {
          id: 'l5_s4',
          waypoints: [{ x: 910, y: 424 }, { x: 1160, y: 424 }],
          patrolSpeed: 76,
          alertSpeed: 145,
          visionRange: 195,
          hearingRange: 250,
          sensitivity: 1.1
        }
      ],
      abacusNodes: [
        {
          id: 'l5_n1',
          name: 'SW Pillar',
          x: 110,
          y: 562,
          columns: [
            { label: 'VORTEX', target: 9, rails: [[4], [6], [3], [-2]] },
            { label: 'KELP', target: 9, rails: [[5], [7], [-3]] },
            { label: 'SHELL', target: 7, rails: [[3], [8], [2], [-4]] }
          ]
        },
        {
          id: 'l5_n2',
          name: 'NW Pillar',
          x: 130,
          y: 226,
          columns: [
            { label: 'CREST', target: 13, rails: [[6], [5], [4], [-2]] },
            { label: 'PEARL', target: 10, rails: [[8], [3], [2], [-3]] },
            { label: 'VENT', target: 6, rails: [[7], [4], [-5]] }
          ]
        },
        {
          id: 'l5_n3',
          name: 'NE Pillar',
          x: 1080,
          y: 226,
          columns: [
            { label: 'RAY', target: 12, rails: [[5], [9], [2], [-4]] },
            { label: 'REEF', target: 10, rails: [[7], [6], [-3]] },
            { label: 'GOLD', target: 15, rails: [[4], [8], [5], [-2]] }
          ]
        },
        {
          id: 'l5_n4',
          name: 'SE Pillar',
          x: 1100,
          y: 562,
          columns: [
            { label: 'DEEP', target: 12, rails: [[6], [7], [2], [-3]] },
            { label: 'ECHO', target: 11, rails: [[9], [4], [3], [-5]] },
            { label: 'TIDE', target: 9, rails: [[5], [8], [-4]] }
          ]
        },
        {
          id: 'l5_master',
          name: 'Final Master Ledger',
          x: 608,
          y: 276,
          requiresSolvedIds: ['l5_n1', 'l5_n2', 'l5_n3', 'l5_n4'],
          noisyMechanism: true,
          columns: [
            { label: 'NORTH', target: 13, rails: [[4], [7], [5], [-3]] },
            { label: 'SOUTH', target: 12, rails: [[6], [8], [2], [-4]] },
            { label: 'EAST', target: 15, rails: [[5], [9], [3], [-2]], resonantRails: [0] },
            { label: 'WEST', target: 12, rails: [[7], [6], [4], [-5]] }
          ]
        }
      ]
    }
  ];

  class LevelManager {
    constructor() {
      this.configs = LEVEL_CONFIGS;
      this.currentLevel = null;
      this.envTime = 0;
    }

    getLevelConfigs() {
      return this.configs;
    }

    getLevelConfig(levelId) {
      return this.configs.find((c) => c.id === levelId) || this.configs[0];
    }

    loadLevel(levelId) {
      const cfg = this.getLevelConfig(levelId);
      const abacusNodes = cfg.abacusNodes.map((n) => new AbacusNode(n));
      const sentries = cfg.sentries.map((s) => new Sentry(s));
      const barriers = cfg.barriers.map((b) => new TideBarrier(b));
      const currents = (cfg.currents || []).map((c) => ({
        ...c,
        timer: c.phaseOffset || 0,
        active: true
      }));

      this.currentLevel = {
        id: cfg.id,
        name: cfg.name,
        difficulty: cfg.difficulty,
        musicTrack: cfg.musicTrack,
        timeLimit: cfg.timeLimit,
        remainingTime: cfg.timeLimit,
        description: cfg.description,
        tutorialSteps: cfg.tutorialSteps || [],
        theme: cfg.theme,
        playerSpawn: { ...cfg.playerSpawn },
        platforms: cfg.platforms.map((p) => ({ ...p })),
        ladders: cfg.ladders.map((l) => ({ ...l })),
        hidingAreas: cfg.hidingAreas.map((h) => ({ ...h })),
        noisyZones: cfg.noisyZones.map((z) => ({ ...z })),
        currents,
        barriers,
        sentries,
        abacusNodes,
        bonusAwardedIds: new Set(),
        restoredGlow: 0
      };
      return this.currentLevel;
    }

    updateEnvironment(dt) {
      this.envTime += dt;
      if (!this.currentLevel) return;
      const currents = this.currentLevel.currents;
      for (let i = 0; i < currents.length; i += 1) {
        const cur = currents[i];
        const total = cur.cycleOn + cur.cycleOff;
        cur.timer = (cur.timer + dt) % total;
        cur.active = cur.timer < cur.cycleOn;
      }
    }

    renderBackground(ctx, level, time, victoryBoost = 0) {
      const theme = level.theme;
      const grad = ctx.createLinearGradient(0, 0, 0, 720);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      // Sunlit / bioluminescent volumetric light rays from above
      ctx.save();
      for (let i = 0; i < 6; i += 1) {
        const baseX = 120 + i * 210 + Math.sin(time * 0.4 + i) * 28;
        ctx.fillStyle = victoryBoost > 0
          ? `rgba(56, 249, 215, ${0.12 + victoryBoost * 0.14})`
          : theme.rayColor;
        ctx.beginPath();
        ctx.moveTo(baseX - 35, 0);
        ctx.lineTo(baseX + 55, 0);
        ctx.lineTo(baseX + 165, 720);
        ctx.lineTo(baseX - 95, 720);
        ctx.closePath();
        ctx.fill();
      }

      // Distinct architectural silhouettes per level
      this._renderStyleSilhouettes(ctx, theme, time, victoryBoost);

      // Swaying background sea plants & corals
      const colors = theme.coralColors;
      for (let i = 0; i < 14; i += 1) {
        const cx = 45 + i * 94 + ((i % 3) * 12);
        const h = 55 + ((i * 29) % 75);
        const sway = Math.sin(time * 1.6 + i) * 9;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.35 + victoryBoost * 0.35;
        ctx.beginPath();
        ctx.moveTo(cx, 636);
        ctx.quadraticCurveTo(cx + sway, 636 - h * 0.5, cx + sway * 1.3, 636 - h);
        ctx.stroke();

        // Glowing sea flower / bulb tip
        ctx.fillStyle = colors[(i + 1) % colors.length];
        ctx.beginPath();
        ctx.arc(cx + sway * 1.3, 636 - h, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderStyleSilhouettes(ctx, theme, time, victoryBoost) {
      ctx.save();
      ctx.globalAlpha = 0.25 + victoryBoost * 0.2;
      if (theme.style === 'garden') {
        // Rounded coral arches
        ctx.strokeStyle = '#38f9d7';
        ctx.lineWidth = 14;
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.arc(260 + i * 380, 640, 150, Math.PI, 0);
          ctx.stroke();
        }
      } else if (theme.style === 'walkway') {
        // Ancient coral pillars & viaducts
        ctx.fillStyle = '#072242';
        for (let i = 0; i < 6; i += 1) {
          ctx.fillRect(140 + i * 210, 140, 32, 500);
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(148 + i * 210, 210 + Math.sin(time + i) * 6, 16, 48);
          ctx.fillStyle = '#072242';
        }
      } else if (theme.style === 'shelves') {
        // Terraced layered reef cliffs
        ctx.fillStyle = '#09345c';
        ctx.beginPath();
        ctx.moveTo(0, 640);
        ctx.lineTo(0, 340);
        ctx.lineTo(280, 310);
        ctx.lineTo(440, 420);
        ctx.lineTo(840, 380);
        ctx.lineTo(1080, 240);
        ctx.lineTo(1280, 290);
        ctx.lineTo(1280, 640);
        ctx.closePath();
        ctx.fill();
      } else if (theme.style === 'abyss') {
        // Jagged deep-sea ruins & glowing rune monoliths
        ctx.fillStyle = '#061129';
        for (let i = 0; i < 5; i += 1) {
          const rx = 120 + i * 260;
          ctx.beginPath();
          ctx.moveTo(rx, 640);
          ctx.lineTo(rx + 25, 220);
          ctx.lineTo(rx + 65, 250);
          ctx.lineTo(rx + 85, 640);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(rx + 36, 300, 8, 90);
          ctx.fillStyle = '#061129';
        }
      } else if (theme.style === 'sanctum') {
        // Grand golden-coral ledger rings behind central sanctum
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(640, 340, 175, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#38f9d7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(640, 340, 225, time * 0.25, time * 0.25 + Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    renderGeometry(ctx, level, time) {
      const theme = level.theme;

      // Hiding Kelp & Anemone Alcoves
      for (let i = 0; i < level.hidingAreas.length; i += 1) {
        const h = level.hidingAreas[i];
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 12);
        ctx.fill();
        ctx.stroke();

        // Swaying kelp fronds
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        for (let k = 0; k < 4; k += 1) {
          const kx = h.x + 14 + k * 16;
          const sway = Math.sin(time * 2.5 + k + i) * 7;
          ctx.beginPath();
          ctx.moveTo(kx, h.y + h.h);
          ctx.quadraticCurveTo(kx + sway, h.y + h.h * 0.5, kx - sway * 0.6, h.y + 10);
          ctx.stroke();
        }
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HIDE (SPACE)', h.x + h.w * 0.5, h.y - 5);
        ctx.restore();
      }

      // Ocean Current Channels
      for (let i = 0; i < level.currents.length; i += 1) {
        const cur = level.currents[i];
        ctx.save();
        ctx.fillStyle = cur.active ? 'rgba(56, 249, 215, 0.2)' : 'rgba(148, 163, 184, 0.08)';
        ctx.strokeStyle = cur.active ? '#38f9d7' : '#64748b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(cur.x, cur.y, cur.w, cur.h, 14);
        ctx.fill();
        ctx.stroke();

        if (cur.active) {
          const dir = cur.vx >= 0 ? 1 : -1;
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = 2.2;
          for (let s = 0; s < 3; s += 1) {
            const offset = ((time * 85 * dir + s * 34) % cur.w + cur.w) % cur.w;
            const sy = cur.y + 18 + s * 22;
            ctx.beginPath();
            ctx.moveTo(cur.x + offset, sy);
            ctx.lineTo(cur.x + offset + 18 * dir, sy);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Coral Ladders
      for (let i = 0; i < level.ladders.length; i += 1) {
        const ld = level.ladders[i];
        ctx.save();
        ctx.strokeStyle = '#38f9d7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ld.x + 8, ld.y);
        ctx.lineTo(ld.x + 8, ld.y + ld.h);
        ctx.moveTo(ld.x + ld.w - 8, ld.y);
        ctx.lineTo(ld.x + ld.w - 8, ld.y + ld.h);
        ctx.stroke();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 3;
        for (let ry = ld.y + 18; ry < ld.y + ld.h - 8; ry += 22) {
          ctx.beginPath();
          ctx.moveTo(ld.x + 8, ry);
          ctx.lineTo(ld.x + ld.w - 8, ry);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Platforms & Reef Shelves
      for (let i = 0; i < level.platforms.length; i += 1) {
        const p = level.platforms[i];
        ctx.save();
        ctx.fillStyle = theme.stoneFill;
        ctx.strokeStyle = p.oneWay ? '#67e8f9' : theme.stoneBorder;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, p.y >= 630 ? 0 : 8);
        ctx.fill();
        ctx.stroke();

        // Bioluminescent moss rim
        ctx.fillStyle = p.oneWay ? 'rgba(103, 232, 249, 0.35)' : 'rgba(56, 249, 215, 0.25)';
        ctx.fillRect(p.x + 2, p.y, p.w - 4, 4);
        ctx.restore();
      }

      // Noisy Resonant Shell Floor Zones (Levels 4-5)
      for (let i = 0; i < level.noisyZones.length; i += 1) {
        const z = level.noisyZones[i];
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RESONANT SHELLS (CROUCH)', z.x + z.w * 0.5, z.y - 5);
        ctx.restore();
      }
    }

    renderThumbnail(canvas, levelId) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const cfg = this.getLevelConfig(levelId);
      const w = canvas.width;
      const h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, cfg.theme.skyTop);
      grad.addColorStop(1, cfg.theme.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Mini platforms scaled from 1280x720
      const sx = w / 1280;
      const sy = h / 720;
      ctx.fillStyle = cfg.theme.stoneFill;
      ctx.strokeStyle = cfg.theme.stoneBorder;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < cfg.platforms.length; i += 1) {
        const p = cfg.platforms[i];
        ctx.fillRect(p.x * sx, p.y * sy, p.w * sx, Math.max(4, p.h * sy));
      }
      // Mini glowing abacus dots
      for (let i = 0; i < cfg.abacusNodes.length; i += 1) {
        const n = cfg.abacusNodes[i];
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc((n.x + 32) * sx, (n.y + 37) * sy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mini sentry dots
      for (let i = 0; i < cfg.sentries.length; i += 1) {
        const s = cfg.sentries[i].waypoints[0];
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(s.x * sx, s.y * sy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const exportsObj = { LevelManager, LEVEL_CONFIGS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.LevelManager = LevelManager;
    root.CoralAbacus.LEVEL_CONFIGS = LEVEL_CONFIGS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
