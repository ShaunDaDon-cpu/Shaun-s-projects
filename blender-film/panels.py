"""Storyboard: one entry per still picture. 'line' = narration line (1-based); 'at' = word index in that line
where this picture cuts in (None = start of the line). Coordinates are set-local metres, angles in degrees.
Characters face -Y at rz=0; rz=90 faces +X, rz=-90 faces -X, rz=180 faces +Y."""

# ---- reusable poses
HUG = dict(armL=(50, -22), elbowL=95, armR=(50, -22), elbowR=95, handL='grab', handR='grab')
BHUG = dict(armL=(55, -38), elbowL=105, armR=(55, -38), elbowR=105, handL='grab', handR='grab')
SQUEEZE = dict(armL=(42, -30), elbowL=115, armR=(42, -30), elbowR=115, handL='fist', handR='fist', head=(12, 0, 0))
SIT_EDGE = dict(legL=(88, 3), kneeL=88, legR=(88, 3), kneeR=88)
ARMS_UP = dict(armL=(165, 25), elbowL=25, armR=(165, 25), elbowR=25, handL='open', handR='open')
LIE_ARMS = dict(armL=(0, 6), armR=(0, 6), elbowL=4, elbowR=4)
DEADPAN_STAND = dict(armL=(0, 5), armR=(0, 5))

def sit_sis(x, y, rz, **pose):
    return dict(loc=(x, y, 0.30), rz=rz, pose={**SIT_EDGE, **HUG, **pose})

# brother/sister lying in their beds, face up, head toward +Y
BRO_BED = dict(loc=(-1.75, 0.13, 0.7), rot=(-90, 0, 0), pose=LIE_ARMS)
SIS_BED = lambda x=-1.5, **pose: dict(loc=(x, 0.76, 0.78), rot=(-90, 0, 0), pose={**LIE_ARMS, **pose})
BRO_FLOOR = dict(loc=(-0.55, -0.3, 0.115), rot=(-90, 0, 0), pose=dict(armL=(0, 12), armR=(0, 12), elbowL=5, elbowR=5))
BLANKET_SIS = ((-1.5, 0.55, 0.83), (0, 0, 0), (1.02, 1, 2.6))

PANELS = [
    # 1 Your little sister knocks on your door at night.
    dict(line=1, set='bro', cam=((0.9, -2.3, 1.75), (-1.1, 1.0, 0.7), 20), bro={**BRO_BED, 'expr': 'sleep'}, clock='1:59'),
    dict(line=1, at=4, set='bro', cam=((-1.75, 1.25, 1.45), (-1.75, 1.72, 0.76), 42), bro={**BRO_BED, 'expr': 'unimpressed'}, clock='1:59'),
    # 2 It's 2 AM.
    dict(line=2, set='bro', cam=((-0.66, 1.25, 0.74), (-0.85, 1.7, 0.6), 55), bro={**BRO_BED, 'expr': 'unimpressed'}, clock='2:00', dof=4),
    # 3 You open it anyways, because apparently you have no survival instincts.
    dict(line=3, set='bro', cam=((0.55, -1.4, 1.5), (2.2, 0.3, 1.15), 30), bro=dict(loc=(1.95, 0.2, 0), rz=90, pose=dict(armR=(70, 5), elbowR=20, handR='grab', armL=(0, 6)), expr='tired'), door=75, hall=True),
    dict(line=3, at=3, set='bro', cam=((2.85, 0.05, 1.58), (1.95, 0.2, 1.55), 50), bro=dict(loc=(1.95, 0.2, 0), rz=90, pose=DEADPAN_STAND, expr='dead_inside'), door=75, hall=True, dof=4),
    # 4 She's standing there holding her teddy bear like it's a hostage.
    dict(line=4, set='bro', cam=((1.6, 0.25, 1.42), (2.95, 0.2, 0.75), 30), sis=dict(loc=(2.95, 0.2, 0), rz=-90, pose=HUG, expr='worried'), door=75, hall=True),
    dict(line=4, at=8, set='bro', cam=((2.32, 0.12, 0.92), (2.95, 0.2, 0.78), 42), sis=dict(loc=(2.95, 0.2, 0), rz=-90, pose=SQUEEZE, expr='pleading', ex=dict(mouth='pout')), door=75, hall=True, dof=4),
    # 5 You ask what she wants.
    dict(line=5, set='bro', cam=((0.9, -0.7, 1.55), (2.75, 0.2, 0.95), 30), bro=dict(loc=(1.95, 0.25, 0), rz=90, pose=dict(armL=(0, 5), armR=(10, 5), head=(18, 0, 0)), expr='unimpressed', ex=dict(mouth='open_small')),
         sis=dict(loc=(2.9, 0.15, 0), rz=-90, pose={**HUG, 'head': (-18, 0, 0)}, expr='worried'), door=75, hall=True),
    # 6 "There's a monster under my bed."
    dict(line=6, set='bro', cam=((2.35, 0.05, 0.95), (2.95, 0.2, 0.86), 40), sis=dict(loc=(2.95, 0.2, 0), rz=-90, pose={**HUG, 'head': (-12, 0, 0)}, expr='pleading', ex=dict(eyes='wide')), door=75, hall=True, dof=4),
    # 7 Excellent. Love that for her.
    dict(line=7, set='bro', cam=((2.95, 0.12, 1.5), (1.95, 0.25, 1.56), 48), bro=dict(loc=(1.95, 0.25, 0), rz=90, pose=dict(head=(14, 0, 0)), expr='unimpressed'), door=75, hall=True, dof=4),
    # 8 You walk her back to her room, because you're the oldest, and that's your fucking job now.
    dict(line=8, set='sis', cam=((0.9, -2.2, 1.35), (-1.4, -0.75, 0.9), 26), bro=dict(loc=(-1.75, -0.65, 0), rz=75, pose=dict(armR=(10, 25), elbowR=10), expr='tired'),
         sis=dict(loc=(-1.25, -1.05, 0), rz=75, pose=dict(armL=(25, 70), elbowL=10, armR=(45, -20), elbowR=90), expr='worried'), teddy={'loc': (-0.95, -1.1, 0.42)}, door=0),
    dict(line=8, at=12, set='sis', cam=((-0.85, -1.15, 1.6), (-1.75, -0.65, 1.57), 46), bro=dict(loc=(-1.75, -0.65, 0), rz=75, pose=dict(head=(5, 0, 0)), expr='dead_inside'), dof=4),
    # 9 You check under the bed.
    dict(line=9, set='sis', cam=((-1.5, 0.45, 0.14), (-1.5, -0.5, 0.2), 30), bro=dict(loc=(-1.5, -1.95, 0.12), rot=(90, 0, 180), pose=dict(head=(-62, 0, 0), armL=(150, 20), elbowL=60, armR=(150, 20), elbowR=60), expr='unimpressed'), flash=(-1.5, -0.2, 0.25)),
    # 10 Nothing. Just a sock and a Goldfish from 2019.
    dict(line=10, set='sis', cam=((-0.5, 0.75, 0.15), (-1.55, 0.75, 0.03), 35), flash=(-0.7, 0.75, 0.25), dof=5),
    # 11 The monster has been evicted. Case closed.
    dict(line=11, set='sis', cam=((0.9, -1.7, 1.3), (-0.55, 0.45, 0.95), 28), bro=dict(loc=(-0.25, 0.1, 0), rz=-25, pose=dict(armL=(35, -25), elbowL=80, armR=(35, -25), elbowR=80, handL='open', handR='open'), expr='smug'),
         sis=sit_sis(-1.05, 0.65, 70), sis_expr='worried'),
    # 12 She points at the closet.
    dict(line=12, set='sis', cam=((0.55, -0.55, 1.0), (-1.05, 0.65, 0.85), 30), sis={**sit_sis(-1.05, 0.65, 90, armR=(85, 0), elbowR=0, handR='point', head=(0, 0, 0)), 'expr': 'scared'}),
    # 13 You check the closet.
    dict(line=13, set='sis', cam=((2.68, 0.8, 1.45), (1.8, 0.75, 1.4), 22), bro=dict(loc=(1.85, 0.8, 0), rz=90, pose=dict(armL=(60, 35), elbowL=15, armR=(60, 35), elbowR=15, handL='open', handR='open'), expr='unimpressed'), closet=1),
    # 14 Nothing. Unfortunately, she's not done.
    dict(line=14, set='sis', cam=((1.0, -1.0, 1.45), (2.15, 0.75, 1.3), 26), bro=dict(loc=(1.85, 0.55, 0), rz=-25, pose=DEADPAN_STAND, expr='unimpressed'), closet=1),
    dict(line=14, at=2, set='sis', cam=((0.35, -0.45, 1.0), (-1.0, 0.75, 1.0), 30), sis={**sit_sis(-1.05, 0.65, 40, armR=(125, -5), elbowR=0, handR='point'), 'expr': 'scared'}, closet=1),
    # 15 She points at the window.
    dict(line=15, set='sis', cam=((-0.2, -1.3, 1.3), (-0.2, 1.2, 1.1), 20), sis={**sit_sis(-1.05, 0.65, 40, armR=(125, -5), elbowR=0, handR='point'), 'expr': 'scared'}, closet=1),
    # 16 You check the window. Something's there.
    dict(line=16, set='sis', cam=((0.6, -0.1, 1.65), (1.05, 2.0, 1.35), 30), bro=dict(loc=(1.05, 1.4, 0), rz=180, pose=dict(armL=(40, 10), elbowL=40, armR=(40, 10), elbowR=40), expr='unimpressed'), closet=1),
    dict(line=16, at=4, set='sis', cam=((1.05, 1.35, 1.32), (1.15, 2.28, 1.24), 45), curtains=0.45, closet=1),
    # 17 It's a cat.
    dict(line=17, set='sis', cam=((1.3, 1.35, 1.32), (1.3, 2.28, 1.24), 45), curtains=1, closet=1, dof=5),
    # 18 She screams.
    dict(line=18, set='sis', cam=((-0.15, 0.55, 0.98), (-1.05, 0.65, 0.92), 40), sis={**sit_sis(-1.05, 0.65, 90, **ARMS_UP), 'expr': 'scream'}, teddy={'loc': (-1.4, 0.7, 0.72), 'rot': (0, 70, 30)}, curtains=1),
    # 19 You scream.
    dict(line=19, set='sis', cam=((1.05, 0.35, 1.55), (1.05, 1.4, 1.5), 40), bro=dict(loc=(1.05, 1.45, 0), rz=0, pose={**ARMS_UP, 'head': (-8, 0, 0)}, expr='scream'), curtains=1),
    # 20 The cat screams.
    dict(line=20, set='sis', cam=((1.3, 1.5, 1.3), (1.3, 2.28, 1.3), 45), cat='scream', curtains=1),
    # 21 Three separate species, all equally unwell.
    dict(line=21, set='sis', cam=((0.25, -2.0, 1.5), (0.0, 1.0, 1.0), 20), cat='scream', curtains=1,
         bro=dict(loc=(1.05, 1.35, 0), rz=-15, pose=ARMS_UP, expr='scream'), sis={**sit_sis(-1.05, 0.65, 60, **ARMS_UP), 'expr': 'scream'}, teddy={'loc': (-1.4, 0.7, 0.72), 'rot': (0, 70, 30)}),
    # 22 You tuck her in. You turn around to leave.
    dict(line=22, set='sis', cam=((0.45, 0.9, 1.9), (-1.1, 1.05, 0.8), 21), sis={**SIS_BED(), 'expr': 'worried'}, blanket=BLANKET_SIS,
         bro=dict(loc=(-0.6, 0.45, 0), rz=-90, pose=dict(spine=(32, 0, 0), armL=(55, -5), elbowL=10, armR=(55, -5), elbowR=10, handL='open', handR='open', head=(10, 0, 0)), expr='tired'), teddy={'loc': (-1.15, 1.45, 0.86), 'rot': (-70, 0, 20)}),
    dict(line=22, at=5, set='sis', cam=((0.45, 0.9, 1.9), (-1.1, 1.05, 0.8), 21), sis={**SIS_BED(), 'expr': 'worried'}, blanket=BLANKET_SIS,
         bro=dict(loc=(-0.45, 0.3, 0), rz=-120, pose=DEADPAN_STAND, expr='tired'), teddy={'loc': (-1.15, 1.45, 0.86), 'rot': (-70, 0, 20)}),
    # 23 She grabs your shirt.
    dict(line=23, set='sis', cam=((0.45, 0.9, 1.9), (-1.1, 1.1, 0.8), 23), sis={**SIS_BED(armL=(25, 80), elbowL=10, handL='grab'), 'expr': 'puppy'}, blanket=BLANKET_SIS,
         bro=dict(loc=(-0.78, 0.82, 0), rz=-150, pose=DEADPAN_STAND, expr='shocked'), teddy=None, dof=5),
    # 24 "Please stay."
    dict(line=24, set='sis', cam=((-1.5, 1.22, 1.42), (-1.5, 1.72, 0.85), 42), sis={**SIS_BED(), 'expr': 'puppy', 'ex': dict(mouth='open_small')}, blanket=BLANKET_SIS, teddy={'loc': (-1.15, 1.45, 0.86), 'rot': (-70, 0, 20)}),
    # 25 Great. Now you're being emotionally held hostage too.
    dict(line=25, set='sis', cam=((-1.3, 1.25, 1.0), (-0.75, 0.8, 1.5), 36), bro=dict(loc=(-0.75, 0.8, 0), rz=-125, pose=dict(head=(22, 0, 0)), expr='dead_inside'), blanket=BLANKET_SIS),
    # 26 Now you're sleeping on the floor.
    dict(line=26, set='sis', cam=((-0.9, 0.55, 2.55), (-0.9, 0.6, 0.0), 15), bro={**BRO_FLOOR, 'expr': 'unimpressed'}, sis={**SIS_BED(), 'expr': 'sleep'}, blanket=BLANKET_SIS, teddy={'loc': (-1.15, 1.45, 0.86), 'rot': (-70, 0, 20)}),
    # 27 No pillow. No blanket. She took both.
    dict(line=27, set='sis', cam=((-0.55, 0.85, 1.3), (-0.55, 1.3, 0.12), 40), bro={**BRO_FLOOR, 'expr': 'tired'}, blanket=BLANKET_SIS),
    dict(line=27, at=4, set='sis', cam=((-1.0, 0.9, 1.7), (-1.5, 1.55, 0.85), 34), sis={**SIS_BED(armL=(40, -30), elbowL=110, armR=(40, -30), elbowR=110), 'expr': 'smug'},
         blanket=((-1.5, 0.75, 0.9), (0, 0, 0), (1.1, 1.3, 1.6)), pillow2=((-1.45, 1.2, 1.0), (0, 0, 10)), teddy=None),
    # 28 Apparently the bodyguard doesn't get benefits.
    dict(line=28, set='sis', cam=((-0.55, 1.2, 1.1), (-0.55, 1.3, 0.12), 45), bro={**BRO_FLOOR, 'expr': 'dead_inside'}),
    # 29 Every time you close your eyes, she whispers,
    dict(line=29, set='sis', cam=((-0.55, 1.2, 1.1), (-0.55, 1.3, 0.12), 45), bro={**BRO_FLOOR, 'expr': 'sleep'}),
    dict(line=29, at=6, set='sis', cam=((-0.3, 0.9, 0.35), (-1.15, 1.5, 0.95), 30), sis={**SIS_BED(-1.15, head=(0, 0, 55)), 'expr': 'worried'}, blanket=BLANKET_SIS, bro={**BRO_FLOOR, 'expr': 'sleep'}, teddy=None),
    # 30 "Are you still there?"
    dict(line=30, set='sis', cam=((-0.4, 1.2, 0.55), (-1.15, 1.6, 0.92), 40), sis={**SIS_BED(-1.15, head=(0, 0, 55)), 'expr': 'whisper'}, blanket=BLANKET_SIS, teddy=None, dof=4),
    # 31 Yes. Unfortunately.
    dict(line=31, set='sis', cam=((-0.55, 1.2, 1.1), (-0.55, 1.3, 0.12), 45), bro={**BRO_FLOOR, 'expr': 'dead_inside'}),
    # 32 At 4 AM, she's snoring like she pays the mortgage.
    dict(line=32, set='sis', cam=((-0.45, 1.25, 0.72), (-0.62, 1.7, 0.6), 55), clock='4:00', dof=4),
    dict(line=32, at=3, set='sis', cam=((-1.5, 0.55, 1.95), (-1.5, 1.2, 0.8), 28), sis={**SIS_BED(armL=(0, 75), elbowL=40, armR=(0, 75), elbowR=40, legL=(0, 25), legR=(0, 25)), 'expr': 'snore'},
         blanket=((-1.5, 0.3, 0.86), (0, 0, 12), (1, 0.6, 1)), zs=(-1.35, 1.55, 1.15), zrot=(20, 0, 0), teddy=None),
    # 33 You're wide awake, staring at the closet, because now you're scared as hell.
    dict(line=33, set='sis', cam=((-0.55, 1.2, 1.1), (-0.55, 1.3, 0.12), 45), bro={**BRO_FLOOR, 'pose': {**BRO_FLOOR['pose'], 'head': (0, 0, 40)}, 'expr': 'scared'}),
    dict(line=33, at=4, set='sis', cam=((-0.35, 1.0, 0.3), (2.4, 0.8, 1.0), 28), closet_r=22),
    dict(line=33, at=9, set='sis', cam=((-0.55, 1.25, 0.78), (-0.55, 1.33, 0.12), 35), bro={**BRO_FLOOR, 'pose': {**BRO_FLOOR['pose'], 'head': (0, 0, 30)}, 'expr': 'scared'}, closet_r=22),
    # 34 You came in here to fight a monster. Now you need a fucking nightlight.
    dict(line=34, set='sis', cam=((0.0, 0.15, 0.95), (-0.05, 1.4, 0.68), 30), bro=dict(loc=(-0.3, 1.35, -0.7), rz=0, pose=dict(legL=(85, 8), kneeL=40, legR=(85, 8), kneeR=40, spine=(8, 0, 0), **BHUG), expr='scared'), teddy='bro', closet_r=22),
    dict(line=34, at=10, set='sis', cam=((0.0, 0.15, 0.95), (-0.05, 1.4, 0.68), 30), bro=dict(loc=(-0.3, 1.35, -0.7), rz=0, pose=dict(legL=(85, 8), kneeL=40, legR=(85, 8), kneeR=40, spine=(8, 0, 0), head=(-6, 0, 8), **BHUG), expr='worried', ex=dict(mouth='smile')), teddy='bro', nl=True, closet_r=22),
]
for p in PANELS:
    if 'sis_expr' in p and 'sis' in p: p['sis']['expr'] = p.pop('sis_expr')
