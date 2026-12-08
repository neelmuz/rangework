// Position diagrams, ported from legacy/visuals.js. Each pose lists coordinates for the head
// (h), shoulder (s), pelvis (p), two arms and two legs, so joint placement can be reviewed.
// Every stretch has a setup pose (a) and a stretch pose (b).

export type Pt = [number, number];

export interface Pose {
  h: Pt;
  s: Pt;
  p: Pt;
  arms: Pt[][];
  legs: Pt[][];
  spine?: 'round' | 'arch';
}

export interface PosePair {
  a: Pose;
  b: Pose;
  view: string;
  cue: string;
}

const pose = (h: Pt, s: Pt, p: Pt, arms: Pt[][], legs: Pt[][]): Pose => ({
  h,
  s,
  p,
  arms,
  legs,
});

const stand = (): Pose =>
  pose(
    [106, 40],
    [106, 63],
    [106, 120],
    [
      [
        [99, 68],
        [84, 98],
        [80, 126],
      ],
      [
        [113, 68],
        [128, 98],
        [132, 126],
      ],
    ],
    [
      [
        [100, 120],
        [93, 156],
        [90, 194],
      ],
      [
        [112, 120],
        [119, 156],
        [122, 194],
      ],
    ],
  );

const kneel = (): Pose =>
  pose(
    [104, 48],
    [104, 70],
    [104, 124],
    [
      [
        [99, 75],
        [124, 103],
        [144, 116],
      ],
      [
        [109, 75],
        [128, 102],
        [143, 116],
      ],
    ],
    [
      [
        [106, 124],
        [148, 126],
        [149, 188],
      ],
      [
        [101, 124],
        [80, 187],
        [44, 190],
      ],
    ],
  );

const seat = (): Pose =>
  pose(
    [84, 65],
    [85, 90],
    [87, 153],
    [
      [
        [81, 96],
        [98, 126],
        [112, 155],
      ],
      [
        [90, 96],
        [106, 125],
        [123, 155],
      ],
    ],
    [
      [
        [88, 153],
        [139, 171],
        [190, 185],
      ],
      [
        [83, 157],
        [128, 182],
        [175, 193],
      ],
    ],
  );

const back = (): Pose =>
  pose(
    [40, 169],
    [61, 174],
    [115, 178],
    [
      [
        [62, 171],
        [84, 156],
        [102, 154],
      ],
      [
        [62, 177],
        [87, 182],
        [112, 184],
      ],
    ],
    [
      [
        [118, 175],
        [153, 135],
        [188, 187],
      ],
      [
        [118, 181],
        [164, 185],
        [201, 188],
      ],
    ],
  );

const table = (): Pose =>
  pose(
    [58, 123],
    [81, 111],
    [139, 113],
    [
      [
        [81, 112],
        [74, 148],
        [73, 185],
      ],
      [
        [85, 112],
        [86, 150],
        [87, 185],
      ],
    ],
    [
      [
        [139, 113],
        [143, 181],
        [183, 187],
      ],
      [
        [143, 113],
        [157, 179],
        [199, 186],
      ],
    ],
  );

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Shorthand for a polyline written as a flat list of [x, y] points. */
const pl = (...points: Pt[]): Pt[] => points;

/** The pair of poses, the view label and the form cue for a stretch id. Unknown ids stand. */
export function posePair(id: string): PosePair {
  let a = stand();
  let b = stand();
  let view = 'Side / front view';
  let cue = 'Stay within a comfortable range.';

  if (['lunge', 'lunge_reach', 'high_lunge', 'quad_lunge'].includes(id)) {
    a = kneel();
    b = clone(a);
    b.h = [116, 48];
    b.s = [116, 70];
    b.p = [116, 124];
    b.legs[0] = pl([118, 124], [153, 128], [153, 188]);
    b.legs[1] = pl([111, 124], [78, 187], [43, 190]);
    b.arms = [
      pl([111, 75], [135, 103], [149, 118]),
      pl([121, 75], [138, 102], [150, 118]),
    ];
    cue = 'Rear hip forward; ribs stacked; front heel grounded.';
    if (id === 'lunge_reach') b.arms[1] = pl([121, 75], [125, 40], [138, 16]);
    if (id === 'high_lunge') {
      a = stand();
      b.legs[1] = pl([111, 124], [81, 151], [48, 190]);
      cue = 'Back knee lifted; hips square.';
    }
    if (id === 'quad_lunge') {
      b.legs[1] = pl([111, 124], [78, 187], [72, 132]);
      b.arms[0] = pl([111, 75], [87, 110], [73, 132]);
      cue = 'Back foot held gently; keep pelvis square.';
    }
  } else if (['ham', 'knee', 'figure'].includes(id)) {
    a = back();
    b = clone(a);
    if (id === 'ham') {
      b.legs[0] = pl([118, 175], [134, 126], [148, 72]);
      b.arms = [
        pl([64, 170], [100, 130], [133, 123]),
        pl([66, 175], [102, 134], [132, 128]),
      ];
      cue = 'Support behind thigh, not on the knee.';
    }
    if (id === 'knee') {
      b.legs[0] = pl([118, 175], [91, 127], [138, 154]);
      b.arms = [pl([64, 170], [76, 137], [93, 128]), pl([65, 175], [83, 143], [98, 131])];
      cue = 'Pull the shin gently; shoulders stay down.';
    }
    if (id === 'figure') {
      a.legs[1] = pl([118, 181], [154, 145], [185, 185]);
      b.legs = [
        pl([118, 175], [140, 128], [173, 168]),
        pl([118, 181], [170, 139], [143, 146]),
      ];
      b.arms = [
        pl([64, 170], [100, 143], [137, 134]),
        pl([64, 176], [104, 149], [141, 137]),
      ];
      cue = 'Cross ankle over thigh; draw supporting leg toward chest.';
    }
    view = 'Side view · legs offset for clarity';
  } else if (id === 'quad') {
    a = pose(
      [41, 158],
      [64, 162],
      [123, 169],
      [pl([65, 160], [85, 178], [112, 184]), pl([65, 165], [96, 157], [123, 157])],
      [pl([124, 166], [166, 167], [205, 175]), pl([124, 173], [167, 177], [205, 187])],
    );
    b = clone(a);
    b.legs[0] = pl([124, 166], [169, 166], [143, 128]);
    b.arms[0] = pl([65, 160], [103, 140], [143, 128]);
    cue = 'Side lying: top heel approaches buttock; hips stacked.';
    view = 'Side view';
  } else if (['calf', 'soleus'].includes(id)) {
    a = pose(
      [126, 45],
      [121, 69],
      [107, 121],
      [pl([116, 73], [135, 105], [146, 129]), pl([124, 73], [143, 107], [152, 130])],
      [pl([110, 121], [149, 151], [151, 192]), pl([102, 122], [72, 151], [42, 191])],
    );
    b = clone(a);
    b.h = [135, 45];
    b.s = [130, 69];
    b.p = [112, 122];
    b.legs[0] = pl([115, 122], [157, 148], [153, 192]);
    b.legs[1] =
      id === 'soleus'
        ? pl([108, 122], [77, 159], [44, 191])
        : pl([108, 122], [76, 157], [44, 191]);
    if (id === 'soleus') {
      b.p = [114, 139];
      b.h = [136, 62];
      b.s = [131, 86];
      b.legs[1] = pl([110, 139], [67, 157], [44, 191]);
    }
    cue =
      id === 'calf'
        ? 'Back heel down; rear knee comfortably straight.'
        : 'Back heel down; rear knee bent.';
  } else if (['butterfly', 'butterfly_hinge'].includes(id)) {
    a = pose(
      [108, 52],
      [108, 76],
      [108, 139],
      [pl([99, 81], [85, 114], [106, 166]), pl([117, 81], [132, 114], [113, 166])],
      [pl([100, 140], [70, 165], [108, 179]), pl([116, 140], [146, 165], [108, 179])],
    );
    b = clone(a);
    b.legs = [
      pl([100, 140], [53, 158], [108, 179]),
      pl([116, 140], [164, 158], [108, 179]),
    ];
    if (id === 'butterfly_hinge') {
      b.h = [108, 77];
      b.s = [108, 101];
      b.p = [108, 140];
    }
    cue = 'Soles together; knees settle outward without force.';
    view = 'Front view';
  } else if (['straddle', 'pancake'].includes(id)) {
    a = pose(
      [110, 55],
      [110, 79],
      [110, 139],
      [pl([102, 85], [83, 123], [78, 157]), pl([118, 85], [137, 123], [142, 157])],
      [pl([104, 140], [67, 166], [23, 194]), pl([116, 140], [153, 166], [197, 194])],
    );
    b = clone(a);
    b.h = id === 'pancake' ? [110, 118] : [110, 83];
    b.s = id === 'pancake' ? [110, 143] : [110, 107];
    b.p = [110, 153];
    b.arms = [
      pl([103, b.s[1]], [88, 165], [86, 188]),
      pl([117, b.s[1]], [132, 165], [134, 188]),
    ];
    b.legs = [
      pl([104, 154], [60, 170], [15, 185]),
      pl([116, 154], [160, 170], [205, 185]),
    ];
    cue = 'Hinge from hips; knees point upward; do not force depth.';
    view = 'Front view · forward hinge';
  } else if (['halfsplit', 'seatedfold', 'pike', 'frontsplit'].includes(id)) {
    a = id === 'halfsplit' || id === 'frontsplit' ? kneel() : seat();
    b = seat();
    b.h = [144, 99];
    b.s = [127, 115];
    b.p = [80, 153];
    b.arms = [
      pl([130, 118], [155, 149], [175, 172]),
      pl([128, 122], [151, 154], [168, 177]),
    ];
    b.legs = [
      pl([83, 153], [139, 171], [192, 185]),
      pl([80, 158], [115, 184], [89, 190]),
    ];
    if (id === 'pike' || id === 'seatedfold')
      b.legs[1] = pl([82, 161], [136, 178], [189, 192]);
    if (id === 'halfsplit') {
      b.p = [87, 130];
      b.s = [119, 91];
      b.h = [131, 70];
      b.legs = [
        pl([90, 130], [140, 156], [190, 184]),
        pl([83, 134], [70, 185], [35, 190]),
      ];
      b.arms = [
        pl([115, 96], [129, 132], [151, 174]),
        pl([123, 96], [140, 132], [162, 174]),
      ];
    }
    if (id === 'frontsplit') {
      b.h = [109, 52];
      b.s = [109, 76];
      b.p = [109, 149];
      b.legs = [
        pl([111, 149], [158, 169], [205, 190]),
        pl([104, 149], [61, 170], [19, 190]),
      ];
      b.arms = [
        pl([102, 82], [91, 129], [85, 184]),
        pl([116, 82], [130, 129], [139, 184]),
      ];
    }
    cue =
      id === 'frontsplit'
        ? 'Hands support weight; hips square; partial depth is valid.'
        : 'Long spine; hinge toward the extended thigh.';
  } else if (['ninety', 'ninety_hinge', 'ninety_switch'].includes(id)) {
    a = pose(
      [112, 58],
      [112, 81],
      [111, 139],
      [pl([104, 86], [88, 120], [76, 153]), pl([119, 86], [141, 119], [157, 147])],
      [pl([104, 141], [68, 171], [117, 184]), pl([118, 140], [162, 154], [180, 192])],
    );
    b = clone(a);
    if (id === 'ninety_hinge') {
      b.h = [92, 91];
      b.s = [99, 115];
      b.arms = [
        pl([94, 120], [74, 142], [67, 165]),
        pl([107, 120], [122, 148], [126, 175]),
      ];
    }
    if (id === 'ninety_switch') {
      b.legs = [
        pl([104, 141], [61, 154], [42, 192]),
        pl([118, 140], [152, 171], [103, 184]),
      ];
    }
    cue = 'Both knees bent; move through the hips, never force knees.';
    view = 'Oblique front view';
  } else if (
    ['frog', 'catcow', 'child', 'child_side', 'thread', 'down_dog', 'dog_pedal'].includes(
      id,
    )
  ) {
    a = table();
    b = clone(a);
    view = 'Side view';
    if (id === 'catcow') {
      a.s = [80, 103];
      a.p = [139, 105];
      b.s = [80, 119];
      b.p = [139, 118];
      a.h = [55, 131];
      b.h = [54, 101];
      a.spine = 'round';
      b.spine = 'arch';
      cue = 'Alternate gentle rounding and arching with your breath.';
    }
    if (id === 'child' || id === 'child_side') {
      b.h = [110, 153];
      b.s = [91, 136];
      b.p = [171, 160];
      b.arms = [pl([88, 139], [64, 164], [29, 187]), pl([94, 141], [73, 168], [39, 192])];
      b.legs = [
        pl([171, 160], [133, 181], [183, 187]),
        pl([174, 164], [143, 186], [195, 191]),
      ];
      cue = 'Hips back toward heels; hands reach forward.';
      if (id === 'child_side')
        cue = 'From this position, walk hands sideways; keep hips centered.';
    }
    if (id === 'down_dog' || id === 'dog_pedal') {
      b.h = [88, 104];
      b.s = [103, 96];
      b.p = [146, 58];
      b.arms = [pl([100, 99], [68, 144], [31, 188]), pl([106, 99], [78, 146], [42, 190])];
      b.legs = [
        pl([144, 60], [164, 123], [186, 188]),
        pl([151, 65], [177, 126], [198, 190]),
      ];
      if (id === 'dog_pedal') b.legs[1] = pl([151, 65], [166, 139], [202, 191]);
      cue = 'Long back; heels reach down; bend knees when needed.';
    }
    if (id === 'thread') {
      b.h = [61, 167];
      b.s = [80, 157];
      b.p = [145, 119];
      b.arms = [
        pl([77, 158], [108, 177], [146, 188]),
        pl([86, 148], [78, 123], [54, 185]),
      ];
      cue = 'Thread one arm under; supporting hand stays grounded.';
    }
    if (id === 'frog') {
      a = pose(
        [110, 43],
        [110, 67],
        [110, 120],
        [pl([102, 74], [86, 115], [82, 157]), pl([118, 74], [134, 115], [138, 157])],
        [pl([104, 122], [73, 156], [73, 191]), pl([116, 122], [147, 156], [147, 191])],
      );
      b = clone(a);
      b.legs = [
        pl([104, 122], [46, 150], [44, 190]),
        pl([116, 122], [174, 150], [176, 190]),
      ];
      b.h = [110, 65];
      b.s = [110, 89];
      b.arms = [
        pl([102, 96], [90, 130], [83, 169]),
        pl([118, 96], [130, 130], [137, 169]),
      ];
      view = 'Front view';
      cue = 'Widen knees gently; hips move back; no knee pain.';
    }
  } else if (['cossack', 'lateral', 'deep_ankle'].includes(id)) {
    a = stand();
    a.legs = [
      pl([100, 120], [67, 157], [35, 194]),
      pl([112, 120], [150, 157], [185, 194]),
    ];
    b = pose(
      [87, 73],
      [87, 97],
      [91, 143],
      [pl([79, 102], [62, 139], [56, 183]), pl([95, 102], [117, 143], [123, 184])],
      [pl([85, 144], [50, 160], [50, 194]), pl([98, 143], [146, 168], [194, 193])],
    );
    if (id === 'cossack') {
      b.h = [77, 92];
      b.s = [77, 116];
      b.p = [75, 167];
      b.legs = [
        pl([69, 167], [40, 165], [46, 194]),
        pl([81, 167], [136, 178], [191, 189]),
      ];
    }
    if (id === 'deep_ankle') {
      b.h = [110, 99];
      b.s = [110, 123];
      b.p = [110, 175];
      b.legs = [
        pl([104, 174], [62, 155], [62, 194]),
        pl([116, 174], [158, 155], [158, 194]),
      ];
      b.arms = [
        pl([102, 128], [89, 159], [83, 188]),
        pl([118, 128], [131, 159], [137, 188]),
      ];
    }
    view = 'Front view';
    cue = 'Bent knee tracks toes; heels grounded; hands may support.';
  } else if (
    ['shoulder', 'triceps', 'chest', 'wrist', 'wristback', 'neck'].includes(id)
  ) {
    b = stand();
    view = 'Front view';
    if (id === 'shoulder') {
      b.arms = [pl([99, 68], [135, 81], [166, 88]), pl([113, 68], [113, 103], [132, 81])];
      cue = 'Support upper arm across chest; keep shoulders low.';
    }
    if (id === 'triceps') {
      b.arms = [pl([99, 68], [98, 15], [117, 72]), pl([113, 68], [143, 30], [100, 19])];
      cue = 'Elbow overhead; opposite hand supports lightly.';
    }
    if (id === 'chest') {
      b.arms = [pl([99, 68], [65, 79], [59, 46]), pl([113, 68], [147, 79], [153, 46])];
      cue = 'Open arms; elbows ease backward; ribs do not flare.';
    }
    if (id === 'wrist' || id === 'wristback') {
      view = 'Side view · use palm direction in cues';
      a.arms = [
        pl([99, 68], [145, 79], [188, 80]),
        pl([113, 68], [138, 110], [164, 105]),
      ];
      b.arms = [
        pl([99, 68], [145, 79], [187, 80], [192, id === 'wrist' ? 56 : 105]),
        pl([113, 68], [142, 113], [189, id === 'wrist' ? 65 : 94]),
      ];
      cue =
        id === 'wrist'
          ? 'Palm up; guide the hand back gently.'
          : 'Palm down; guide the fingers downward gently.';
    }
    if (id === 'neck') {
      b.h = [122, 42];
      cue = 'Small tilt; shoulders stay relaxed; no pulling on the head.';
    }
  } else if (id === 'twist') {
    a = seat();
    b = clone(a);
    b.legs[0] = pl([88, 153], [116, 117], [129, 190]);
    b.arms = [pl([81, 96], [59, 142], [51, 185]), pl([90, 96], [123, 135], [116, 119])];
    b.h = [72, 65];
    cue = 'Rotate toward bent leg; keep both sitting bones down.';
    view = 'Oblique side view';
  } else if (id === 'hinge') {
    b.h = [177, 105];
    b.s = [154, 110];
    b.p = [104, 128];
    b.legs = [
      pl([100, 129], [92, 159], [90, 194]),
      pl([112, 129], [123, 158], [125, 194]),
    ];
    b.arms = [
      pl([151, 115], [159, 147], [165, 175]),
      pl([157, 115], [174, 146], [180, 174]),
    ];
    cue = 'Hips back; soft knees; spine long.';
  } else if (['march', 'swing', 'open'].includes(id)) {
    b.legs[0] =
      id === 'swing'
        ? pl([100, 120], [66, 140], [30, 155])
        : id === 'open'
          ? pl([100, 120], [61, 126], [60, 168])
          : pl([100, 120], [66, 136], [90, 171]);
    b.arms =
      id === 'march'
        ? [pl([99, 68], [90, 42], [82, 16]), pl([113, 68], [122, 42], [130, 16])]
        : a.arms;
    cue = 'Repeat slowly; switch legs halfway or alternate as cued.';
  } else if (['step', 'arms'].includes(id)) {
    b.arms = [pl([99, 68], [62, 71], [30, 65]), pl([113, 68], [151, 71], [183, 65])];
    b.legs = [
      pl([100, 120], [82, 157], [64, 194]),
      pl([112, 120], [136, 157], [159, 194]),
    ];
    cue =
      id === 'arms'
        ? 'Small arm circles; reverse; then relaxed shoulder rolls.'
        : 'Small side steps with gentle arm sweeps.';
  } else if (id === 'ankle') {
    a = seat();
    b = clone(a);
    b.legs[0] = pl([88, 153], [137, 153], [184, 153]);
    cue = 'Circle ankle gently, then spread and curl toes.';
    view = 'Seated side view';
  }

  return { a, b, view, cue };
}
