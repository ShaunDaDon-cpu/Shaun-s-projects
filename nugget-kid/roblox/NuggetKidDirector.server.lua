--[[
	NUGGET KID — Director (server Script)
	Put this Script in ServerScriptService. Put NuggetKidCamera (LocalScript) in StarterPlayer > StarterPlayerScripts.

	What it does
	  * Builds every set from Parts (town plaza, Sandwich-O-Matic, festival stage, school hallway,
	    bedroom, family house, Nugget Kid restaurant) with bright colours.
	  * Builds R6 rigs for the cast + a 40-person crowd, colours them, dresses them through
	    HumanoidDescription (catalog IDs in OUTFITS), and draws every face as a SurfaceGui so each
	    expression can change exactly on its line.
	  * Runs the 37-line timeline: poses, faces, props, FX, lighting moods — every frame, on Heartbeat.
	  * Publishes the shot list (captions + camera keys + impacts) to ReplicatedStorage for the
	    camera LocalScript, then starts after the client reports ready, with a 3 second black pre-roll.

	Set Lighting > Technology = Future in the Properties window (scripts can't change it).
--]]

local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")

Players.CharacterAutoLoads = false -- the viewer has no avatar; the camera script films the scene
-- with StreamingEnabled, stream around the plaza instead of a (missing) avatar
local focus = Instance.new("Part"); focus.Name = "NuggetKidFocus"; focus.Anchored = true; focus.CanCollide = false; focus.Transparency = 1; focus.Position = Vector3.new(0, 5, 0); focus.Parent = workspace
local function setFocus(plr) plr.ReplicationFocus = focus end
Players.PlayerAdded:Connect(setFocus); for _, plr in ipairs(Players:GetPlayers()) do setFocus(plr) end
pcall(function() if workspace.StreamingEnabled then warn("[NuggetKid] Tip: turn off Workspace.StreamingEnabled so every set loads for the camera.") end end)

local PREROLL = 3
local PI = math.pi

------------------------------------------------------------------------------------------------
-- OUTFITS — catalog IDs. Body colours give the shirt/pants look; paste free classic Shirt/Pants
-- IDs in shirt/pants if you want textured clothes. hairId = Roblox-made free hairs:
--   63690008  Pal Hair      451221329  True Blue Hair
-- Any character with hairId = nil gets a hair/hat built from Parts (style = "...").
------------------------------------------------------------------------------------------------
local C = Color3.fromRGB
local OUTFITS = {
	kid   = { skin = C(242,195,154), shirt = C(255,138,30), pants = C(47,90,168), shoes = C(255,255,255), hairId = 63690008, style = "messy", hair = C(138,84,38), decal = "nugget", freckles = true },
	mom   = { skin = C(233,180,138), shirt = C(142,79,209), pants = C(43,47,74), shoes = C(122,32,80), style = "long", hair = C(58,33,18), lashes = true },
	dad   = { skin = C(240,199,160), shirt = C(47,158,91), pants = C(184,155,106), shoes = C(74,48,32), hairId = 63690008, style = "short", hair = C(58,33,18), decal = "polo", mustache = true, glasses = true },
	gma   = { skin = C(244,210,181), shirt = C(232,120,159), pants = C(107,79,138), shoes = C(90,60,90), style = "bun", hair = C(216,216,222), decal = "cardigan", glasses = true, lashes = true, scale = 0.92 },
	sis   = { skin = C(242,195,154), shirt = C(255,111,181), pants = C(126,200,255), shoes = C(255,61,139), style = "pigtails", hair = C(242,193,78), decal = "star", lashes = true, scale = 0.72 },
	mayor = { skin = C(242,201,168), shirt = C(36,36,44), pants = C(36,36,44), shoes = C(17,17,17), style = "tophat", hair = C(154,154,154), decal = "sash", mustache = true, mustColor = C(217,217,217) },
	bully = { skin = C(201,139,94), shirt = C(59,111,224), pants = C(48,48,58), shoes = C(30,30,30), style = "cap", capColor = C(217,58,58), scale = 0.95 },
}
-- Optional: an uploaded copy of soundtrack.wav. 0 = silent.
local SOUNDTRACK_ID = 0

------------------------------------------------------------------------------------------------
-- helpers
------------------------------------------------------------------------------------------------
local function clamp(x, a, b) a = a or 0; b = b or 1; return math.min(b, math.max(a, x)) end
local function lerp(a, b, t) return a + (b - a) * t end
local function ease(t) t = clamp(t); return t < .5 and 4 * t * t * t or 1 - ((-2 * t + 2) ^ 3) / 2 end
local function eout(t) t = clamp(t); return 1 - (1 - t) ^ 3 end
local function ein(t) t = clamp(t); return t * t * t end
local function back(t) t = clamp(t); local c = 2.2; return 1 + (c + 1) * (t - 1) ^ 3 + c * (t - 1) ^ 2 end
local function seg(t, a, b) return clamp((t - a) / (b - a)) end
local function rand(seed) return Random.new(seed) end
local V3 = Vector3.new
local CF = CFrame.new
local ANG = CFrame.Angles

local root = Instance.new("Folder"); root.Name = "NuggetKidSet"; root.Parent = workspace

local function part(props)
	local p = Instance.new(props.Class or "Part")
	p.Anchored = props.Anchored ~= false
	p.CanCollide = false
	p.CastShadow = props.Shadow ~= false
	p.Material = props.Material or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth; p.BottomSurface = Enum.SurfaceType.Smooth
	if props.Shape then p.Shape = props.Shape end
	p.Size = props.Size or V3(1, 1, 1)
	p.Color = props.Color or C(200, 200, 200)
	p.Transparency = props.Transparency or 0
	p.CFrame = props.CFrame or CF()
	p.Name = props.Name or "Part"
	p.Parent = props.Parent
	return p
end
-- Persistent = always sent to the viewer, even with StreamingEnabled and no avatar
local function persist(m) pcall(function() m.ModelStreamingMode = Enum.ModelStreamingMode.Persistent end) end
local function model(name, parent) local m = Instance.new("Model"); m.Name = name; persist(m); m.Parent = parent or root; return m end
local function block(parent, sx, sy, sz, x, y, z, color, mat) return part({ Size = V3(sx, sy, sz), CFrame = CF(x, y, z), Color = color, Material = mat, Parent = parent }) end
local function cylY(parent, r, h, x, y, z, color, mat) -- upright cylinder
	return part({ Shape = Enum.PartType.Cylinder, Size = V3(h, r * 2, r * 2), CFrame = CF(x, y, z) * ANG(0, 0, PI / 2), Color = color, Material = mat, Parent = parent })
end
local function ball(parent, d, x, y, z, color, mat) return part({ Shape = Enum.PartType.Ball, Size = V3(d, d, d), CFrame = CF(x, y, z), Color = color, Material = mat, Parent = parent }) end
local function ellip(parent, sx, sy, sz, x, y, z, color, mat) -- non-uniform sphere (Ball parts are always uniform)
	local p = part({ Size = V3(sx, sy, sz), CFrame = CF(x, y, z), Color = color, Material = mat, Parent = parent })
	local m = Instance.new("SpecialMesh"); m.MeshType = Enum.MeshType.Sphere; m.Parent = p
	return p
end

local function sign(p, face, text, bg, fg, stroke, font)
	local g = Instance.new("SurfaceGui"); g.Face = face; g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; g.PixelsPerStud = 50; g.LightInfluence = 0.6; g.Parent = p
	local l = Instance.new("TextLabel"); l.Size = UDim2.fromScale(1, 1); l.BackgroundColor3 = bg or C(255, 210, 63); l.BackgroundTransparency = bg and 0 or 1
	l.Text = text; l.TextColor3 = fg or C(228, 87, 46); l.Font = font or Enum.Font.LuckiestGuy; l.TextScaled = true; l.Parent = g
	local pad = Instance.new("UIPadding"); pad.PaddingTop = UDim.new(.08, 0); pad.PaddingBottom = UDim.new(.08, 0); pad.PaddingLeft = UDim.new(.04, 0); pad.PaddingRight = UDim.new(.04, 0); pad.Parent = l
	local s = Instance.new("UIStroke"); s.Color = stroke or C(58, 29, 0); s.Thickness = 6; s.Parent = l
	return g
end

-- visibility toggling for whole groups (caches original transparency)
local function setVisible(inst, on)
	if inst:GetAttribute("nkVis") == on then return end
	inst:SetAttribute("nkVis", on)
	for _, d in ipairs(inst:GetDescendants()) do
		if d:IsA("BasePart") then
			if d:GetAttribute("nkT") == nil then d:SetAttribute("nkT", d.Transparency) end
			d.Transparency = on and d:GetAttribute("nkT") or 1
		elseif d:IsA("SurfaceGui") or d:IsA("BillboardGui") then d.Enabled = on
		elseif d:IsA("Light") then
			if d:GetAttribute("nkE") == nil then d:SetAttribute("nkE", d.Enabled) end
			d.Enabled = on and d:GetAttribute("nkE") or false
		elseif d:IsA("ParticleEmitter") then d.Enabled = on
		elseif d:IsA("Decal") then
			if d:GetAttribute("nkT") == nil then d:SetAttribute("nkT", d.Transparency) end
			d.Transparency = on and d:GetAttribute("nkT") or 1
		end
	end
end

------------------------------------------------------------------------------------------------
-- LIGHTING (Future) + moods
------------------------------------------------------------------------------------------------
-- Lighting.Technology can't be read or written by scripts: set it to Future in the Properties window.
Lighting.GlobalShadows = true
Lighting.EnvironmentDiffuseScale = 1; Lighting.EnvironmentSpecularScale = 0.6
Lighting.ShadowSoftness = 0.25
for _, n in ipairs({ "NK_Atmo", "NK_CC", "NK_Bloom", "NK_Rays" }) do local o = Lighting:FindFirstChild(n); if o then o:Destroy() end end
local atmo = Instance.new("Atmosphere"); atmo.Name = "NK_Atmo"; atmo.Parent = Lighting
local cc = Instance.new("ColorCorrectionEffect"); cc.Name = "NK_CC"; cc.Parent = Lighting
local bloom = Instance.new("BloomEffect"); bloom.Name = "NK_Bloom"; bloom.Intensity = 0.6; bloom.Size = 30; bloom.Threshold = 1.6; bloom.Parent = Lighting
local rays = Instance.new("SunRaysEffect"); rays.Name = "NK_Rays"; rays.Intensity = 0.04; rays.Parent = Lighting

local MOODS = {
	day       = { clock = 13.6, bright = 3.2, amb = C(120,130,150), oamb = C(150,160,180), shift = C(255,240,220), atm = { C(199,227,255), C(120,160,210), .22, .15 }, tint = C(255,255,255), sat = .25, con = .08 },
	festival  = { clock = 16.6, bright = 3.0, amb = C(130,110,110), oamb = C(170,140,130), shift = C(255,200,150), atm = { C(255,211,168), C(200,120,110), .25, .2 }, tint = C(255,240,225), sat = .3, con = .1 },
	aftermath = { clock = 15.0, bright = 1.4, amb = C(110,110,115), oamb = C(120,120,125), shift = C(200,200,200), atm = { C(160,155,148), C(90,85,80), .45, .5 }, tint = C(225,225,230), sat = -.35, con = .05 },
	tense     = { clock = 17.7, bright = 2.4, amb = C(120,70,70), oamb = C(150,80,70), shift = C(255,140,90), atm = { C(224,96,60), C(90,31,43), .35, .3 }, tint = C(255,215,200), sat = .15, con = .15 },
	indoor    = { clock = 13.0, bright = 2.6, amb = C(150,140,130), oamb = C(170,160,150), shift = C(255,240,220), atm = { C(255,226,184), C(255,226,184), .15, 0 }, tint = C(255,250,240), sat = .2, con = .05 },
	night     = { clock = 0.5, bright = 0.6, amb = C(60,50,110), oamb = C(70,55,130), shift = C(120,120,255), atm = { C(58,36,102), C(27,20,64), .3, .1 }, tint = C(225,210,255), sat = .2, con = .15 },
}
local curMood
local function mood(name)
	if curMood == name then return end
	curMood = name
	local m = MOODS[name]
	Lighting.ClockTime = m.clock; Lighting.Brightness = m.bright; Lighting.Ambient = m.amb; Lighting.OutdoorAmbient = m.oamb
	Lighting.ColorShift_Top = m.shift
	atmo.Color = m.atm[1]; atmo.Decay = m.atm[2]; atmo.Density = m.atm[3]; atmo.Haze = m.atm[4]; atmo.Glare = 0
	cc.TintColor = m.tint; cc.Saturation = m.sat; cc.Contrast = m.con
end

------------------------------------------------------------------------------------------------
-- SETS
------------------------------------------------------------------------------------------------
local sets = {}

-- TOWN
do
	local g = model("Town"); sets.town = g
	block(g, 400, 1, 400, 0, -0.5, 0, C(124, 201, 91))
	part({ Shape = Enum.PartType.Cylinder, Size = V3(0.2, 68, 68), CFrame = CF(0, 0.05, 0) * ANG(0, 0, PI / 2), Color = C(233, 220, 196), Material = Enum.Material.Pavement, Parent = g })
	local r = rand(3)
	local cols = { C(255,107,107), C(255,209,102), C(6,214,160), C(76,201,240), C(247,140,107), C(179,136,235), C(255,158,205), C(144,224,239) }
	local roofs = { C(157,47,47), C(45,106,159), C(106,76,147), C(43,122,75), C(140,90,43) }
	for i = 0, 13 do
		local a = (i / 14) * PI * 2 + .12
		local R = 42 + r:NextNumber() * 6
		local w, hh = 10 + r:NextNumber() * 4, 8 + r:NextNumber() * 6
		local base = CFrame.lookAt(V3(math.cos(a) * R, 0, math.sin(a) * R), V3(0, 0, 0)) -- front faces plaza
		local function at(x, y, z) return base * CF(x, y, -z) end
		part({ Size = V3(w, hh, 9), CFrame = at(0, hh / 2, 0), Color = cols[i % #cols + 1], Parent = g })
		local rc = roofs[i % #roofs + 1]
		part({ Class = "WedgePart", Size = V3(w + .6, 3.5, 5), CFrame = at(0, hh + 1.75, 2.25), Color = rc, Parent = g })
		part({ Class = "WedgePart", Size = V3(w + .6, 3.5, 5), CFrame = at(0, hh + 1.75, -2.25) * ANG(0, PI, 0), Color = rc, Parent = g })
		part({ Size = V3(2.2, 3.6, .3), CFrame = at(0, 1.8, 4.55), Color = C(107, 62, 31), Parent = g })
		for _, x in ipairs({ -w / 3.2, w / 3.2 }) do
			for _, y in ipairs({ hh * .45, hh * .78 }) do
				if y < hh - 1 then part({ Size = V3(1.8, 1.8, .25), CFrame = at(x, y, 4.55), Color = C(255, 241, 184), Material = Enum.Material.Neon, Transparency = .15, Parent = g }) end
			end
		end
	end
	for i = 1, 18 do
		local a, R = r:NextNumber() * PI * 2, 36 + r:NextNumber() * 30
		local x, z = math.cos(a) * R, math.sin(a) * R
		block(g, .9, 3, .9, x, 1.5, z, C(122, 74, 36))
		block(g, 4, 3.2, 4, x, 4.2, z, C(63, 174, 73), Enum.Material.Grass)
		block(g, 2.8, 2.2, 2.8, x, 6.2, z, C(86, 200, 92), Enum.Material.Grass)
	end
	for i = 0, 7 do
		local a = i / 8 * PI * 2
		local x, z = math.cos(a) * 31, math.sin(a) * 31
		cylY(g, .18, 6, x, 3, z, C(43, 43, 48))
		local l = ball(g, .9, x, 6.2, z, C(255, 243, 196), Enum.Material.Neon)
		local pl = Instance.new("PointLight"); pl.Range = 14; pl.Brightness = 1.2; pl.Color = C(255, 225, 170); pl.Parent = l
	end
end

-- FAMILY HOUSE (door faces -x at x=20)
do
	local g = model("FamilyHouse"); sets.famhouse = g
	local base = CF(20, 0, 6) * ANG(0, -PI / 2, 0) * ANG(0, PI, 0) -- local -Z (front) faces world -X
	local function at(x, y, z) return base * CF(-x, y, -z) end
	part({ Size = V3(14, 10, 8), CFrame = at(0, 5, -4), Color = C(126, 200, 255), Parent = g })
	part({ Class = "WedgePart", Size = V3(14.6, 4.5, 4.3), CFrame = at(0, 12.25, -1.85), Color = C(217, 72, 72), Parent = g })
	part({ Class = "WedgePart", Size = V3(14.6, 4.5, 4.3), CFrame = at(0, 12.25, -6.15) * ANG(0, PI, 0), Color = C(217, 72, 72), Parent = g })
	part({ Size = V3(3.6, 6, .3), CFrame = at(0, 3, .05), Color = C(90, 52, 22), Parent = g })
	part({ Size = V3(3, 5.4, .25), CFrame = at(0, 2.7, .2), Color = C(138, 90, 43), Parent = g })
	part({ Size = V3(4.6, .6, 1.4), CFrame = at(0, .3, .8), Color = C(217, 203, 176), Parent = g })
	for _, x in ipairs({ -4.5, 4.5 }) do part({ Size = V3(2.4, 2.4, .3), CFrame = at(x, 5, .05), Color = C(255, 241, 184), Material = Enum.Material.Neon, Transparency = .15, Parent = g }) end
end

-- SANDWICH-O-MATIC (front faces +z)
local machine = { }
do
	local g = model("SandwichOMatic"); machine.body = g
	local red, yel, dark = C(228, 87, 46), C(255, 210, 63), C(58, 42, 42)
	block(g, 9, 9, 6, 0, 4.5, -16, red)
	block(g, 9.6, .8, 6.6, 0, 9.2, -16, yel); block(g, 9.6, .8, 6.6, 0, .4, -16, yel)
	block(g, 4, 2.6, .6, 0, 3.1, -13, dark); block(g, 4.4, .4, 1.6, 0, 1.7, -12.6, yel)
	local sp = block(g, 8.6, 2.6, .1, 0, 7.0, -12.95, yel); sign(sp, Enum.NormalId.Back, "BOOYAH!", yel, red)
	local lp = block(g, 6, 1.1, .1, 0, 5.2, -12.95, dark); sign(lp, Enum.NormalId.Back, "SANDWICH-O-MATIC", C(58, 29, 0), yel, C(20, 10, 0))
	cylY(g, 1.1, 3.5, -2.5, 11.2, -17, C(143, 154, 166), Enum.Material.Metal)
	ball(g, 5.2, 1.5, 9.6, -16, C(191, 239, 255), Enum.Material.Glass).Transparency = .55
	-- big sandwich in the dome
	cylY(g, 1.5, .5, 1.5, 9.9, -16, C(231, 180, 106)); cylY(g, 1.7, .15, 1.5, 10.2, -16, C(95, 194, 74))
	cylY(g, 1.65, .6, 1.5, 10.55, -16, C(199, 123, 48)); ellip(g, 3.3, 1.6, 3.3, 1.5, 11.0, -16, C(233, 166, 79))
	machine.bulbs = {}
	for i = 0, 8 do local b = ball(g, .56, -4 + i, 8.55, -12.85, C(255, 242, 160), Enum.Material.Neon); table.insert(machine.bulbs, b) end
	for _, s in ipairs({ 1, -1 }) do cylY(g, .45, 7, s * 5.2, 3.5, -17, C(143, 154, 166), Enum.Material.Metal) end
	g.PrimaryPart = g:GetChildren()[1]
	machine.home = g:GetPivot()

	local rb = model("SandwichOMaticRubble"); machine.rubble = rb
	part({ Shape = Enum.PartType.Cylinder, Size = V3(0.12, 22, 22), CFrame = CF(0, 0.1, -16) * ANG(0, 0, PI / 2), Color = C(42, 37, 34), Material = Enum.Material.Slate, Parent = rb })
	local r = rand(11)
	local rc = { C(228, 87, 46), C(58, 42, 42), C(255, 210, 63), C(85, 80, 76) }
	for i = 1, 26 do
		local p = part({ Size = V3(.8 + r:NextNumber() * 2.4, .5 + r:NextNumber() * 1.8, .8 + r:NextNumber() * 2.2), Color = rc[i % 4 + 1], Parent = rb,
			CFrame = CF((r:NextNumber() - .5) * 11, .3 + r:NextNumber() * .6, -16 + (r:NextNumber() - .5) * 8) * ANG(r:NextNumber() * 2, r:NextNumber() * 3, r:NextNumber() * 2) })
	end
	block(rb, 7, 3, 5, 0, 1.5, -16, C(58, 48, 44), Enum.Material.Slate)
	local smoke = block(rb, 1, 1, 1, 0, 3, -16, C(0, 0, 0)); smoke.Transparency = 1
	local pe = Instance.new("ParticleEmitter"); pe.Name = "RubbleSmoke"; pe.Texture = "rbxasset://textures/particles/smoke_main.dds"
	pe.Color = ColorSequence.new(C(70, 66, 62)); pe.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 3), NumberSequenceKeypoint.new(1, 9) })
	pe.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, .3), NumberSequenceKeypoint.new(1, 1) }); pe.Lifetime = NumberRange.new(3, 4); pe.Rate = 8
	pe.Speed = NumberRange.new(2, 4); pe.SpreadAngle = Vector2.new(25, 25); pe.Parent = smoke; machine.rubbleSmoke = pe
end

-- FESTIVAL dressing
do
	local g = model("Festival"); sets.festival = g
	block(g, 16, 1.6, 6, 0, .8, -7.5, C(106, 76, 147)); block(g, 16.4, .3, 6.4, 0, 1.65, -7.5, C(255, 210, 63))
	for _, x in ipairs({ -7.6, 7.6 }) do block(g, .6, 13, .6, x, 6.5, -10.1, C(255, 210, 63)) end
	local ban = block(g, 15, 3.2, .2, 0, 11.4, -10.1, C(228, 87, 46)); sign(ban, Enum.NormalId.Back, "BIG BOOYAH FESTIVAL", C(228, 87, 46), C(255, 210, 63))
	block(g, 2.4, 2.6, 1.6, 3.5, 2.9, -6.3, C(228, 87, 46))
	local cols = { C(255, 93, 93), C(255, 210, 63), C(62, 193, 211), C(123, 211, 137), C(179, 136, 235) }
	for line = 0, 5 do
		local a0 = line / 6 * PI * 2; local a1 = a0 + PI * .55
		local p0 = V3(math.cos(a0) * 30, 11, math.sin(a0) * 30); local p1 = V3(math.cos(a1) * 30, 11, math.sin(a1) * 30)
		local mid = (p0 + p1) / 2 * .35; mid = V3(mid.X, 14, mid.Z)
		for i = 0, 25 do
			local t = i / 25
			local p = (1 - t) ^ 2 * p0 + 2 * (1 - t) * t * mid + t * t * p1
			part({ Class = "WedgePart", Size = V3(.08, 1.2, 1.2), CFrame = CFrame.lookAt(p, p + (p1 - p0).Unit) * ANG(PI, 0, 0), Color = cols[i % 5 + 1], Shadow = false, Parent = g })
		end
	end
	local r = rand(5)
	sets.balloons = {}
	for i = 1, 16 do
		local a, R = r:NextNumber() * PI * 2, 14 + r:NextNumber() * 14
		local b = ellip(g, 1.8, 2.2, 1.8, math.cos(a) * R, 9 + r:NextNumber() * 6, math.sin(a) * R - 6, cols[i % 5 + 1])
		table.insert(sets.balloons, { p = b, base = b.Position, i = i })
	end
	local conf = block(g, 40, 1, 30, 0, 22, 0, C(0, 0, 0)); conf.Transparency = 1; conf.Name = "ConfettiEmitter"
	local pe = Instance.new("ParticleEmitter"); pe.Name = "Confetti"
	pe.Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, cols[1]), ColorSequenceKeypoint.new(.25, cols[2]), ColorSequenceKeypoint.new(.5, cols[3]), ColorSequenceKeypoint.new(.75, cols[4]), ColorSequenceKeypoint.new(1, cols[5]) })
	pe.Size = NumberSequence.new(.35); pe.Lifetime = NumberRange.new(6, 8); pe.Rate = 0; pe.Speed = NumberRange.new(3, 5); pe.Rotation = NumberRange.new(0, 360); pe.RotSpeed = NumberRange.new(-200, 200)
	pe.EmissionDirection = Enum.NormalId.Bottom; pe.SpreadAngle = Vector2.new(20, 20); pe.LightEmission = .3; pe.Parent = conf
	sets.confetti = pe
end

-- RESTAURANT (front faces +z)
do
	local g = model("NuggetKidRestaurant"); sets.restaurant = g
	local function at(x, y, z) return CF(x, y, -16 + z) end
	local function b(sx, sy, sz, x, y, z, col, mat) return part({ Size = V3(sx, sy, sz), CFrame = at(x, y, z), Color = col, Material = mat, Parent = g }) end
	b(18, 11, 9, 0, 5.5, -1.5, C(255, 210, 63)); b(18.6, 1, 9.6, 0, 11.3, -1.5, C(228, 87, 46))
	b(2.6, 4.6, .3, -7.2, 2.3, 3.05, C(138, 90, 43)); b(10, 4.8, .2, 0, 4.9, 3.05, C(107, 62, 31))
	b(10, 2.4, 1.6, 0, 1.2, 5.6, C(228, 87, 46)); b(10.4, .3, 2, 0, 2.5, 5.6, C(255, 255, 255))
	for _, x in ipairs({ -5.1, 5.1 }) do b(.5, 7, .5, x, 3.5, 6.3, C(255, 255, 255)) end
	b(11, .7, 3.8, 0, 7.2, 4.9, C(228, 87, 46))
	for i = 0, 7 do part({ Size = V3(1.375, .25, 1.7), CFrame = at(-4.81 + i * 1.375, 7.75, 6.55) * ANG(-.45, 0, 0), Color = i % 2 == 1 and C(255, 255, 255) or C(228, 87, 46), Parent = g }) end
	sets.shutter = b(10, 4.4, .2, 0, 4.65, 6.6, C(228, 87, 46)); sets.shutterTop = 6.85
	local sg = b(15, 4.2, .2, 0, 13.9, -1, C(228, 87, 46)); sign(sg, Enum.NormalId.Back, "NUGGET KID", C(228, 87, 46), C(255, 210, 63)); sets.rsign = sg
	b(15.4, 4.6, .4, 0, 13.9, -1.25, C(58, 29, 0))
	local nug = ellip(g, 3.4, 2.2, 2.8, 7.4, 15.6, -16.6, C(226, 155, 56), Enum.Material.Sand); sets.bigNug = nug
	local menu = b(3.6, 3.6, .1, -7.6, 6.6, 3.1, C(58, 29, 0)); sign(menu, Enum.NormalId.Back, "MENU\n6 PC\n12 PC\nNO SAUCE", C(58, 29, 0), C(255, 255, 255), C(0, 0, 0), Enum.Font.FredokaOne)
	local spot = Instance.new("SurfaceLight"); spot.Face = Enum.NormalId.Back; spot.Range = 12; spot.Brightness = 2; spot.Color = C(255, 220, 160); spot.Parent = sg
end

-- SCHOOL hallway (x + 200)
do
	local g = model("School"); sets.school = g
	local ox = 200
	block(g, 40, 1, 60, ox, -.5, 0, C(217, 210, 195))
	for _, s in ipairs({ 1, -1 }) do
		block(g, 1, 14, 60, ox + s * 9, 7, 0, C(242, 230, 201))
		for i = 0, 17 do block(g, .6, 6.5, 2.2, ox + s * 8.4, 3.4, -24 + i * 2.6, ({ C(59, 111, 224), C(232, 74, 95), C(46, 196, 182) })[i % 3 + 1], Enum.Material.Metal) end
	end
	block(g, 18, 1, 60, ox, 14, 0, C(242, 230, 201)); block(g, 18, 14, 1, ox, 7, -24, C(242, 230, 201))
	local ban = block(g, 12, 2.6, .2, ox, 10, -23.4, C(59, 111, 224)); sign(ban, Enum.NormalId.Back, "GO BLOCKS!", C(59, 111, 224), C(255, 255, 255))
	for i = 0, 3 do local l = block(g, 4, .3, 1.5, ox, 13.4, -18 + i * 10, C(255, 255, 255), Enum.Material.Neon); local pl = Instance.new("PointLight"); pl.Range = 16; pl.Brightness = 1.5; pl.Parent = l end
end

-- BEDROOM / training room (x - 200)
local bedroom = {}
do
	local g = model("Bedroom"); sets.bedroom = g
	local ox = -200
	block(g, 30, 1, 30, ox, -.5, 0, C(155, 107, 67), Enum.Material.WoodPlanks)
	block(g, 30, 14, 1, ox, 7, -10, C(127, 183, 232)); block(g, 1, 14, 30, ox - 12, 7, 0, C(140, 195, 240)); block(g, 1, 14, 30, ox + 12, 7, 0, C(140, 195, 240))
	part({ Shape = Enum.PartType.Cylinder, Size = V3(.1, 10, 10), CFrame = CF(ox, .05, 0) * ANG(0, 0, PI / 2), Color = C(255, 138, 30), Material = Enum.Material.Fabric, Parent = g })
	block(g, 5, 1.6, 8, ox - 7, .8, -6, C(90, 52, 22)); block(g, 4.8, .8, 7.8, ox - 7, 1.9, -6, C(76, 201, 240), Enum.Material.Fabric); block(g, 3, .6, 1.6, ox - 7, 2.5, -9, C(255, 255, 255), Enum.Material.Fabric)
	local p1 = block(g, 5, 6.5, .1, ox + 4, 7.5, -9.45, C(255, 210, 63)); sign(p1, Enum.NormalId.Back, "NEVER\nGIVE\nUP", C(255, 210, 63), C(228, 87, 46))
	local p2 = block(g, 4, 4, .1, ox - 3, 8, -9.45, C(228, 87, 46)); sign(p2, Enum.NormalId.Back, "BOOYAH\nPRACTICE", C(228, 87, 46), C(255, 255, 255))
	block(g, 2.2, 1.4, 2, ox + 6, .7, 3, C(51, 51, 56), Enum.Material.Metal)
	block(g, 4, 3, 2.4, ox + 8.5, 1.5, -8, C(176, 120, 80), Enum.Material.Wood)
	-- stage lights for the cape shot
	local rig = block(g, 1, 1, 1, ox, 14, 6, C(0, 0, 0)); rig.Transparency = 1
	local spot = Instance.new("SpotLight"); spot.Face = Enum.NormalId.Bottom; spot.Angle = 50; spot.Range = 30; spot.Brightness = 0; spot.Color = C(255, 79, 216); spot.Parent = rig
	bedroom.spotPart = rig; bedroom.spot = spot
	local fillP = block(g, 1, 1, 1, ox - 5, 6, 4, C(0, 0, 0)); fillP.Transparency = 1
	local fill = Instance.new("PointLight"); fill.Range = 20; fill.Brightness = 0; fill.Color = C(79, 216, 255); fill.Parent = fillP; bedroom.fill = fill
	local fogP = block(g, 18, 1, 9, ox, .6, 0, C(0, 0, 0)); fogP.Transparency = 1
	local fog = Instance.new("ParticleEmitter"); fog.Texture = "rbxasset://textures/particles/smoke_main.dds"; fog.Color = ColorSequence.new(C(217, 200, 255))
	fog.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 3), NumberSequenceKeypoint.new(1, 6) }); fog.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, .5), NumberSequenceKeypoint.new(1, 1) })
	fog.Lifetime = NumberRange.new(3, 4); fog.Rate = 0; fog.Speed = NumberRange.new(.5, 1.5); fog.SpreadAngle = Vector2.new(80, 10); fog.Enabled = true; fog.Parent = fogP; bedroom.fog = fog
end

------------------------------------------------------------------------------------------------
-- FACES (SurfaceGui drawings — no asset IDs needed)
------------------------------------------------------------------------------------------------
local EXPR = {
	neutral = { "dot", "flat", "smile" }, happy = { "dot", "up", "grin", blush = true }, joy = { "arc", "up", "grin", blush = true },
	hopeful = { "big", "up", "smallsmile", blush = true }, sad = { "dot", "sad", "frown" }, deadpan = { "lid", "flat", "flat" },
	shocked = { "wide", "high", "O" }, scream = { "wide", "high", "BIGO" }, angry = { "dot", "angry", "teeth" }, furious = { "wide", "angry", "yell" },
	determined = { "dot", "angry", "smirk" }, smug = { "lid", "smug", "smirk" }, sneaky = { "side", "angry", "flat" }, whisper = { "side", "sad", "o" },
	laugh = { "arc", "up", "yell", blush = true }, chew = { "lid", "flat", "chew" }, blank = { "dot", "none", "flat" }, sing = { "arc", "up", "O", blush = true },
	awe = { "sparkle", "up", "o", blush = true }, pleading = { "sparkle", "sad", "smallsmile", blush = true }, yell = { "dot", "up", "yell" }, stern = { "dot", "angry", "flat" },
}
local INK = C(29, 20, 16)
local function fr(parent, x, y, w, h, col, round, rot, z)
	local f = Instance.new("Frame"); f.AnchorPoint = Vector2.new(.5, .5); f.Position = UDim2.fromOffset(x, y); f.Size = UDim2.fromOffset(w, h)
	f.BackgroundColor3 = col or INK; f.BorderSizePixel = 0; f.Rotation = rot or 0; f.ZIndex = z or 2
	if round then local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(round == true and .5 or round, 0); c.Parent = f end
	f.Parent = parent; return f
end
local function ring(parent, x, y, d, thick, col, z)
	local f = fr(parent, x, y, d, d, col, true, 0, z); f.BackgroundTransparency = 1
	local s = Instance.new("UIStroke"); s.Thickness = thick; s.Color = col or INK; s.Parent = f; return f
end
local function clip(parent, x, y, w, h) -- top-left anchored clipping box
	local f = Instance.new("Frame"); f.Position = UDim2.fromOffset(x, y); f.Size = UDim2.fromOffset(w, h); f.BackgroundTransparency = 1; f.ClipsDescendants = true; f.ZIndex = 2; f.Parent = parent; return f
end

local function drawFace(gui, expr, f)
	gui:ClearAllChildren()
	local e = EXPR[expr] or EXPR.neutral
	local L, R, Y, MY = 84, 172, 112, 186
	if f.soot then for _, s in ipairs({ { 60, 70, 60 }, { 190, 160, 52 }, { 120, 200, 44 }, { 200, 60, 36 } }) do fr(gui, s[1], s[2], s[3], s[3], C(40, 35, 30), true).BackgroundTransparency = .45 end end
	if e.blush then for _, x in ipairs({ 52, 204 }) do fr(gui, x, 158, 44, 24, C(255, 90, 110), true).BackgroundTransparency = .65 end end
	if f.freckles then for _, p in ipairs({ { 44, 150 }, { 58, 158 }, { 50, 166 }, { 198, 150 }, { 212, 158 }, { 204, 166 } }) do fr(gui, p[1], p[2], 7, 7, C(150, 80, 40), true) end end
	for side, x in ipairs({ L, R }) do
		local kind = e[1]
		if kind == "arc" then local c = clip(gui, x - 26, Y - 14, 52, 22); ring(c, 26, 26, 40, 10)
		elseif kind == "wide" then local w = fr(gui, x, Y, 58, 66, C(255, 255, 255), true); local s = Instance.new("UIStroke"); s.Thickness = 5; s.Color = INK; s.Parent = w; fr(gui, x, Y + 2, 22, 22, INK, true, 0, 3)
		elseif kind == "big" then fr(gui, x, Y, 42, 56, INK, true); fr(gui, x - 7, Y - 10, 16, 16, C(255, 255, 255), true, 0, 3); fr(gui, x + 6, Y + 8, 8, 8, C(255, 255, 255), true, 0, 3)
		elseif kind == "sparkle" then fr(gui, x, Y, 48, 62, INK, true); fr(gui, x - 8, Y - 11, 20, 20, C(255, 255, 255), true, 0, 3); fr(gui, x + 7, Y + 9, 12, 12, C(255, 255, 255), true, 0, 3)
		elseif kind == "lid" then local c = clip(gui, x - 20, Y + 3, 40, 24); fr(c, 20, 0, 34, 40, INK, true); fr(gui, x, Y + 3, 48, 8, INK, true)
		elseif kind == "side" then fr(gui, x - 8, Y, 30, 44, INK, true); fr(gui, x - 16, Y - 6, 12, 12, C(255, 255, 255), true, 0, 3)
		else fr(gui, x, Y, 32, 46, INK, true); fr(gui, x - 5, Y - 8, 12, 12, C(255, 255, 255), true, 0, 3) end
		if f.lashes and kind ~= "arc" and kind ~= "lid" then local s = side == 1 and -1 or 1; fr(gui, x + s * 21, Y - 23, 16, 6, INK, true, s * 40) end
	end
	local B = ({ flat = { -6, -6 }, up = { -14, -12 }, high = { -26, -26 }, sad = { -4, -22 }, angry = { -22, 4 }, smug = { -6, -6 } })[e[2]]
	if B then
		local yb = Y - 40
		local ang = math.deg(math.atan2(B[2] - B[1], 42))
		fr(gui, L - 1, yb + (B[1] + B[2]) / 2, 46, 11, f.browColor or INK, true, ang)
		local RB = e[2] == "smug" and { -24, -18 } or B
		fr(gui, R + 1, yb + (RB[1] + RB[2]) / 2, 46, 11, f.browColor or INK, true, -math.deg(math.atan2(RB[2] - RB[1], 42)))
	end
	if f.glasses then for _, x in ipairs({ L, R }) do ring(gui, x, Y, 68, 7, C(43, 43, 43), 4) end; fr(gui, 128, Y, 20, 7, C(43, 43, 43), false, 0, 4) end
	local m = e[3]
	if m == "smile" then local c = clip(gui, 94, MY - 26, 68, 38); ring(c, 34, 0, 60, 10)
	elseif m == "smallsmile" then local c = clip(gui, 106, MY - 18, 44, 26); ring(c, 22, 0, 36, 9)
	elseif m == "grin" then local c = clip(gui, 86, MY - 14, 84, 44); fr(c, 42, 0, 84, 84, INK, true); fr(gui, 128, MY - 8, 62, 10, C(255, 255, 255), false, 0, 3); fr(gui, 128, MY + 14, 40, 14, C(232, 96, 106), true, 0, 3)
	elseif m == "frown" then local c = clip(gui, 98, MY - 8, 60, 30); ring(c, 30, 30, 52, 10)
	elseif m == "flat" then fr(gui, 128, MY, 50, 10, INK, true)
	elseif m == "O" then fr(gui, 128, MY, 34, 44, INK, true)
	elseif m == "o" then fr(gui, 128, MY, 16, 20, INK, true)
	elseif m == "BIGO" then fr(gui, 128, MY + 2, 60, 76, INK, true); fr(gui, 128, MY + 24, 34, 18, C(232, 96, 106), true, 0, 3)
	elseif m == "teeth" then local t = fr(gui, 128, MY, 64, 26, C(255, 255, 255), false); local s = Instance.new("UIStroke"); s.Thickness = 6; s.Color = INK; s.Parent = t; fr(gui, 128, MY, 64, 4, INK, false, 0, 3)
	elseif m == "yell" then local c = clip(gui, 88, MY - 22, 80, 62); fr(c, 40, 0, 80, 120, INK, 0.35); fr(gui, 128, MY - 16, 62, 10, C(255, 255, 255), false, 0, 3); fr(gui, 128, MY + 26, 44, 16, C(232, 96, 106), true, 0, 3)
	elseif m == "smirk" then fr(gui, 132, MY - 2, 58, 10, INK, true, -16)
	elseif m == "chew" then fr(gui, 128, MY - 2, 46, 10, INK, true, -4); fr(gui, 176, MY - 10, 36, 36, C(255, 120, 120), true).BackgroundTransparency = .6 end
	if e.tears then for _, x in ipairs({ L - 2, R + 2 }) do fr(gui, x, Y + 30, 18, 32, C(94, 200, 255), true, 0, 4) end end
	if f.mustache then for _, s in ipairs({ -1, 1 }) do fr(gui, 128 + s * 27, MY - 26, 56, 18, f.mustColor or C(74, 42, 20), true, s * 12, 4) end end
	if f.bandage then local b = fr(gui, 128, 54, 220, 36, C(243, 226, 196), false, -20, 5); fr(gui, 128, 54, 24, 10, C(221, 51, 51), false, -20, 6); fr(gui, 128, 54, 10, 24, C(221, 51, 51), false, -20, 6) end
end

------------------------------------------------------------------------------------------------
-- R6 RIGS
------------------------------------------------------------------------------------------------
local castFolder = Instance.new("Folder"); castFolder.Name = "Cast"; castFolder.Parent = root
local PARK = CF(0, -400, 0)

local function conv(x, y, z, rx, ry, rz) -- film space (char faces +Z, +X = char's left) -> Roblox part-local
	return CF(-x, y, -z) * ANG(-(rx or 0), ry or 0, -(rz or 0))
end

local function buildRig(name)
	local m = Instance.new("Model"); m.Name = name; persist(m)
	local function P(n, size) local p = part({ Name = n, Size = size, Anchored = false, Parent = m }); return p end
	local hrp = P("HumanoidRootPart", V3(2, 2, 1)); hrp.Transparency = 1; hrp.Anchored = true
	local torso, head = P("Torso", V3(2, 2, 1)), P("Head", V3(1.2, 1.2, 1.2))
	local la, ra, ll, rl = P("Left Arm", V3(1, 2, 1)), P("Right Arm", V3(1, 2, 1)), P("Left Leg", V3(1, 2, 1)), P("Right Leg", V3(1, 2, 1))
	local hum = Instance.new("Humanoid"); hum.RigType = Enum.HumanoidRigType.R6
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None; hum.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	hum.Parent = m
	m.PrimaryPart = hrp
	local function motor(n, p0, p1, c0, c1) local j = Instance.new("Motor6D"); j.Name = n; j.Part0 = p0; j.Part1 = p1; j.C0 = c0; j.C1 = c1; j.Parent = p0; return j end
	local rot = ANG(-PI / 2, 0, PI)
	motor("RootJoint", hrp, torso, rot, rot)
	motor("Neck", torso, head, CF(0, 1, 0) * rot, CF(0, -.6, 0) * rot)
	motor("Right Shoulder", torso, ra, CF(1, .5, 0) * ANG(0, PI / 2, 0), CF(-.5, .5, 0) * ANG(0, PI / 2, 0))
	motor("Left Shoulder", torso, la, CF(-1, .5, 0) * ANG(0, -PI / 2, 0), CF(.5, .5, 0) * ANG(0, -PI / 2, 0))
	motor("Right Hip", torso, rl, CF(1, -1, 0) * ANG(0, PI / 2, 0), CF(.5, 1, 0) * ANG(0, PI / 2, 0))
	motor("Left Hip", torso, ll, CF(-1, -1, 0) * ANG(0, -PI / 2, 0), CF(-.5, 1, 0) * ANG(0, -PI / 2, 0))
	local function att(p, n, pos) local a = Instance.new("Attachment"); a.Name = n; a.Position = pos; a.Parent = p end
	att(head, "HairAttachment", V3(0, .6, 0)); att(head, "HatAttachment", V3(0, .6, 0)); att(head, "FaceFrontAttachment", V3(0, 0, -.6)); att(head, "FaceCenterAttachment", V3(0, 0, 0))
	att(torso, "NeckAttachment", V3(0, 1, 0)); att(torso, "BodyFrontAttachment", V3(0, 0, -.5)); att(torso, "BodyBackAttachment", V3(0, 0, .5)); att(torso, "WaistCenterAttachment", V3(0, -1, 0))
	att(la, "LeftShoulderAttachment", V3(0, 1, 0)); att(ra, "RightShoulderAttachment", V3(0, 1, 0))
	return m
end

local function weldTo(p0, p1, c0) local w = Instance.new("Weld"); w.Part0 = p0; w.Part1 = p1; w.C0 = c0; w.Parent = p1; return w end
local function attach(char, partName, size, color, c0, props)
	if char.scaled and char.scale ~= 1 then local s = char.scale; size = size * s; c0 = CF(c0.Position * s) * c0.Rotation end
	local p = part({ Size = size, Color = color, Anchored = false, Parent = char.model, Shape = props and props.Shape, Material = props and props.Material, Class = props and props.Class })
	p.Massless = true; weldTo(char.model[partName], p, c0); return p
end

-- part-built hair, offsets in film units (head pivot at neck), converted to head-local
local function hairParts(c, style, col, o)
	local function add(w, h, d, x, y, z, rx, rz, shape, colr)
		local p = attach(c, "Head", V3(w, h, d), colr or col, conv(x, y - .62, z, rx, 0, rz), { Shape = shape }); return p
	end
	if style == "messy" then add(1.36, .3, 1.36, 0, 1.33, -.02); add(.42, .38, .42, .32, 1.5, .15, .3, -.4); add(.42, .38, .42, -.3, 1.52, .05, -.2, .5); add(1.38, .85, .3, 0, .98, -.56); add(.42, .26, .16, -.32, 1.2, .62, 0, .3); add(.38, .24, .16, .28, 1.22, .62, 0, -.35)
	elseif style == "short" then add(1.38, .3, 1.38, 0, 1.3, 0); add(1.38, .8, .3, 0, 1.0, -.55); add(1.36, .22, .18, 0, 1.2, .62)
	elseif style == "long" then add(1.42, .34, 1.42, 0, 1.33, 0); add(1.48, 1.9, .34, 0, .55, -.58); add(.24, 1.5, 1.2, .72, .7, -.06); add(.24, 1.5, 1.2, -.72, .7, -.06); add(.9, .3, .2, .2, 1.18, .63, 0, -.2)
	elseif style == "bun" then add(1.36, .3, 1.36, 0, 1.3, 0); add(1.36, .7, .26, 0, 1.0, -.58); add(.84, .84, .84, 0, 1.62, -.25, 0, 0, Enum.PartType.Ball)
	elseif style == "pigtails" then add(1.38, .32, 1.38, 0, 1.33, 0); add(1.38, .7, .26, 0, 1.0, -.57); add(.45, .8, .45, .95, 1.0, -.1, 0, .5); add(.45, .8, .45, -.95, 1.0, -.1, 0, -.5); add(1.1, .26, .18, 0, 1.18, .63)
	elseif style == "cap" then local cc2 = o.capColor or C(217, 58, 58); add(1.4, .5, 1.4, 0, 1.35, 0, 0, 0, nil, cc2); add(1.2, .1, .8, 0, 1.16, .9, 0, 0, nil, cc2); add(1.36, .5, .3, 0, 1.0, -.56)
	elseif style == "tophat" then
		local hat = C(29, 29, 36)
		add(1.36, .28, 1.36, 0, 1.28, 0)
		local function cyl(r, h, y, colr) attach(c, "Head", V3(h, r * 2, r * 2), colr, CF(0, y - .62, 0) * ANG(0, 0, PI / 2), { Shape = Enum.PartType.Cylinder }) end
		cyl(1.05, .1, 1.36, hat); cyl(.68, 1.2, 1.98, hat); cyl(.7, .22, 1.55, C(192, 57, 43))
	end
end

-- torso decals
local function torsoDecal(c, kind)
	local g = Instance.new("SurfaceGui"); g.Face = Enum.NormalId.Front; g.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize; g.CanvasSize = Vector2.new(256, 256); g.LightInfluence = 1; g.Parent = c.model.Torso
	if kind == "nugget" then local n = fr(g, 128, 128, 120, 96, C(226, 155, 56), true, -8); local s = Instance.new("UIStroke"); s.Thickness = 8; s.Color = C(122, 67, 16); s.Parent = n; for _, p in ipairs({ { 110, 110 }, { 148, 124 }, { 122, 150 } }) do fr(g, p[1], p[2], 14, 14, C(196, 122, 34), true, 0, 3) end
	elseif kind == "sash" then local b = fr(g, 128, 128, 380, 64, C(192, 57, 43), false, 45); local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = "MAYOR"; t.Font = Enum.Font.LuckiestGuy; t.TextScaled = true; t.TextColor3 = C(255, 210, 63); t.ZIndex = 3; t.Parent = b
	elseif kind == "polo" then fr(g, 112, 20, 50, 50, C(255, 255, 255), false, 45); fr(g, 144, 20, 50, 50, C(255, 255, 255), false, 45); fr(g, 128, 0, 120, 30, C(47, 158, 91), false, 0, 3); for _, y in ipairs({ 92, 126 }) do fr(g, 128, y, 14, 14, C(29, 107, 62), true, 0, 3) end
	elseif kind == "cardigan" then fr(g, 128, 128, 40, 256, C(255, 242, 246), false); for _, y in ipairs({ 50, 110, 170, 230 }) do fr(g, 128, y, 18, 18, C(185, 74, 122), true, 0, 3) end
	elseif kind == "star" then local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = "★"; t.TextScaled = true; t.TextColor3 = C(255, 246, 168); t.Parent = g
	elseif kind == "apron" then local a = fr(g, 128, 133, 156, 246, C(255, 255, 255), false); local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, .5); t.Position = UDim2.fromScale(0, .2); t.BackgroundTransparency = 1; t.Text = "NUGGET\nKID"; t.Font = Enum.Font.LuckiestGuy; t.TextScaled = true; t.TextColor3 = C(228, 87, 46); t.ZIndex = 3; t.Parent = a
	end
	return g
end

local chars, crowd, cast = {}, {}, {}
local function makeChar(name, o)
	local m = buildRig(name); m.Parent = castFolder
	local c = { name = name, model = m, o = o, scale = o.scale or 1, props = {}, flags = { lashes = o.lashes, glasses = o.glasses, mustache = o.mustache, mustColor = o.mustColor, freckles = o.freckles, browColor = o.browColor } }
	-- dress through HumanoidDescription (body colours + optional catalog clothes/hair)
	local desc = Instance.new("HumanoidDescription")
	desc.HeadColor = o.skin; desc.TorsoColor = o.shirt; desc.LeftArmColor = o.shirt; desc.RightArmColor = o.shirt; desc.LeftLegColor = o.pants; desc.RightLegColor = o.pants
	if o.shirtId then desc.Shirt = o.shirtId end
	if o.pantsId then desc.Pants = o.pantsId end
	if o.hairId then desc.HairAccessory = tostring(o.hairId) end
	m:PivotTo(CF(0, 3, 0))
	local ok, err = pcall(function() m.Humanoid:ApplyDescription(desc) end)
	if not ok then
		warn(("[NuggetKid] %s: ApplyDescription failed (%s) — using body colours + part hair"):format(name, tostring(err)))
		for _, pn in ipairs({ "Head", "Torso", "Left Arm", "Right Arm", "Left Leg", "Right Leg" }) do
			m[pn].Color = (pn == "Head" and o.skin) or ((pn:find("Leg")) and o.pants) or o.shirt
		end
	end
	-- keep the blocky head: strip any head mesh / default face decal ApplyDescription added
	local head = m.Head
	head.Size = V3(1.2, 1.2, 1.2)
	for _, d in ipairs(head:GetChildren()) do if d:IsA("SpecialMesh") or d:IsA("DataModelMesh") or (d:IsA("Decal") and d.Name == "face") then d:Destroy() end end
	local hasHair = false
	for _, d in ipairs(m:GetChildren()) do if d:IsA("Accessory") then hasHair = true end end
	-- hands + shoes so sleeves/pants read like the film
	attach(c, "Right Arm", V3(1.02, .55, 1.02), o.skin, CF(0, -.75, 0)); attach(c, "Left Arm", V3(1.02, .55, 1.02), o.skin, CF(0, -.75, 0))
	attach(c, "Right Leg", V3(1.04, .35, 1.08), o.shoes or C(43, 43, 43), CF(0, -.83, -.02)); attach(c, "Left Leg", V3(1.04, .35, 1.08), o.shoes or C(43, 43, 43), CF(0, -.83, -.02))
	if not hasHair or o.style == "tophat" or o.style == "cap" then hairParts(c, o.style, o.hair or C(74, 42, 20), o) end
	if o.decal then torsoDecal(c, o.decal) end
	-- face
	local fg = Instance.new("SurfaceGui"); fg.Name = "Face"; fg.Face = Enum.NormalId.Front; fg.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize; fg.CanvasSize = Vector2.new(256, 256); fg.LightInfluence = 1; fg.Parent = head
	c.faceGui = fg
	-- scale (sister / grandma / crowd)
	if c.scale ~= 1 then pcall(function() m:ScaleTo(c.scale) end) end
	c.scaled = true
	c.hrp = m.HumanoidRootPart; c.torso = m.Torso
	c.j = {}; c.base = {}
	for _, n in ipairs({ "RootJoint", "Neck", "Right Shoulder", "Left Shoulder", "Right Hip", "Left Hip" }) do
		local j = (n == "RootJoint") and c.hrp:FindFirstChild(n) or c.torso:FindFirstChild(n)
		c.j[n] = j; c.base[n] = j.C0
	end
	m.Humanoid.EvaluateStateMachine = false
	for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") then d.CanCollide = false; d.CanQuery = false end end
	c.hrp.CFrame = PARK
	c.ek = ""
	table.insert(chars, c)
	return c
end

for k, o in pairs(OUTFITS) do cast[k] = makeChar(k, o) end
do
	local r = rand(7)
	local skins = { C(242,195,154), C(233,180,138), C(201,139,94), C(141,90,59), C(244,210,181), C(255,217,102), C(176,120,80) }
	local shirts = { C(232,74,95), C(46,196,182), C(255,191,31), C(67,97,238), C(123,211,137), C(242,138,178), C(255,127,17), C(155,93,229), C(0,187,249), C(241,91,181), C(67,170,139), C(254,228,64) }
	local pants = { C(43,47,74), C(61,64,91), C(38,70,83), C(109,89,122), C(29,53,87), C(92,64,51) }
	local styles = { "short", "messy", "long", "cap", "bun", "short", "bald", "pigtails" }
	local hcs = { C(58,33,18), C(17,17,17), C(242,193,78), C(138,59,18), C(216,216,222), C(90,52,22) }
	local hairIds = { 63690008, 451221329 }
	local function pick(t) return t[r:NextInteger(1, #t)] end
	for i = 1, 40 do
		local man = i <= 3
		local o = { skin = pick(skins), shirt = man and ({ C(91,108,143), C(143,91,91), C(91,143,106) })[i] or pick(shirts), pants = pick(pants),
			style = man and "short" or pick(styles), hair = pick(hcs), capColor = pick(shirts), mustache = man or r:NextNumber() < .15,
			lashes = r:NextNumber() < .35, glasses = r:NextNumber() < .15, scale = man and 1.12 or (r:NextNumber() < .25 and .8 or .92 + r:NextNumber() * .14) }
		if not man and r:NextNumber() < .3 then o.hairId = pick(hairIds) end
		table.insert(crowd, makeChar("Townie" .. i, o))
	end
end

------------------------------------------------------------------------------------------------
-- PROPS, POOLS, FX
------------------------------------------------------------------------------------------------
local fx = Instance.new("Model"); fx.Name = "FX"; persist(fx); fx.Parent = root
local function sandwichModel(parent, s)
	local g = model("Sandwich", parent); s = s or 1
	cylY(g, .62 * s, .2 * s, 0, 0, 0, C(231, 180, 106)); cylY(g, .7 * s, .06 * s, 0, .13 * s, 0, C(95, 194, 74))
	block(g, 1.4 * s, .28 * s, 1.15 * s, 0, .27 * s, 0, C(199, 123, 48)); ellip(g, 1.32 * s, .7 * s, 1.32 * s, 0, .5 * s, 0, C(233, 166, 79))
	g.PrimaryPart = g:GetChildren()[1]
	return g
end
local function nuggetPart(parent, seed)
	local r = rand(seed)
	local p = part({ Shape = Enum.PartType.Ball, Size = V3(1, 1, 1), Color = C(226, 155, 56), Material = Enum.Material.Sand, Parent = parent })
	local m = Instance.new("SpecialMesh"); m.MeshType = Enum.MeshType.Sphere; m.Scale = V3(.6 + r:NextNumber() * .15, .38 + r:NextNumber() * .08, .5 + r:NextNumber() * .1); m.Parent = p
	p:SetAttribute("yaw", r:NextNumber() * 3)
	return p
end
local function anchoredModelVisible(mdl, on) setVisible(mdl, on) end

local pools = { nug = {}, sw = {}, debris = {}, text = {} }
for i = 1, 24 do local p = nuggetPart(fx, i + 20); p.CFrame = PARK; table.insert(pools.nug, p) end
for i = 1, 10 do local m = sandwichModel(fx); m:PivotTo(PARK); table.insert(pools.sw, m) end
for i = 1, 30 do local p = part({ Size = V3(.6 + (i % 3) * .3, .4 + (i % 2) * .4, .6), Color = ({ C(228, 87, 46), C(255, 210, 63), C(58, 42, 42), C(231, 180, 106) })[i % 4 + 1], CFrame = PARK, Parent = fx }); table.insert(pools.debris, p) end
local tumble = part({ Shape = Enum.PartType.Ball, Size = V3(2.2, 2.2, 2.2), Color = C(176, 138, 74), Material = Enum.Material.Grass, CFrame = PARK, Parent = fx })
local leaf = part({ Size = V3(1.8, .05, 1.2), Color = C(95, 194, 74), CFrame = PARK, Parent = fx })

-- the dog (shot 2): anchored blocky model, built facing -Z
local dog = {}
do
	local g = model("Dog", fx)
	local fur, dark, ink = C(217, 160, 102), C(138, 90, 43), C(29, 20, 16)
	local function b(sx, sy, sz, x, y, z, col, rz) return part({ Size = V3(sx, sy, sz), CFrame = CF(x, y, z) * ANG(0, 0, rz or 0), Color = col or fur, Parent = g }) end
	g.PrimaryPart = b(1.4, 1.1, 2.4, 0, 1.5, 0)
	for _, q in ipairs({ { .45, .8 }, { -.45, .8 }, { .45, -.8 }, { -.45, -.8 } }) do b(.4, 1.1, .4, q[1], .55, -q[2]) end
	b(1.2, 1.1, 1.1, 0, 2.4, -1.2); b(.7, .5, .5, 0, 2.15, -1.9, C(239, 196, 140)); b(.25, .2, .15, 0, 2.34, -2.17, ink)
	for _, sx in ipairs({ 1, -1 }) do b(.35, .7, .2, sx * .6, 2.65, -1.1, dark, sx * .5); b(.16, .2, .05, sx * .27, 2.62, -1.77, ink) end
	dog.tail = b(.25, .25, .9, 0, 2.1, 1.55)
	dog.model = g; g:PivotTo(PARK)
	dog.sw = sandwichModel(fx, .75); dog.sw:PivotTo(PARK)
end
local glow = part({ Size = V3(.2, .2, .2), Transparency = 1, CFrame = PARK, Parent = fx })
local glowLight = Instance.new("PointLight"); glowLight.Color = C(255, 211, 107); glowLight.Range = 10; glowLight.Brightness = 3; glowLight.Enabled = false; glowLight.Parent = glow

-- billboard text pop-ups
local textHolder = part({ Size = V3(1, 1, 1), Transparency = 1, CFrame = PARK, Parent = fx })
local function textPop(name)
	if pools.text[name] then return pools.text[name] end
	local a = Instance.new("Attachment"); a.Parent = textHolder
	local bb = Instance.new("BillboardGui"); bb.Adornee = a; bb.AlwaysOnTop = true; bb.LightInfluence = 0; bb.Enabled = false; bb.Parent = a
	local l = Instance.new("TextLabel"); l.Size = UDim2.fromScale(1, 1); l.BackgroundTransparency = 1; l.Font = Enum.Font.LuckiestGuy; l.TextScaled = true; l.Text = name; l.Parent = bb
	local s = Instance.new("UIStroke"); s.Thickness = 5; s.Color = C(29, 20, 16); s.Parent = l
	pools.text[name] = { a = a, bb = bb, l = l }
	return pools.text[name]
end

-- particle bursts
local function emitterPart(name, texture, color, size, life, speed)
	local p = part({ Size = V3(1, 1, 1), Transparency = 1, CFrame = PARK, Parent = fx, Name = name })
	local pe = Instance.new("ParticleEmitter"); pe.Texture = texture; pe.Color = ColorSequence.new(color); pe.Size = size; pe.Lifetime = life
	pe.Speed = speed; pe.SpreadAngle = Vector2.new(180, 180); pe.Rate = 0; pe.LightEmission = .6; pe.Enabled = true; pe.Parent = p
	pe.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0), NumberSequenceKeypoint.new(1, 1) })
	return { p = p, pe = pe }
end
local sparkleFX = emitterPart("Sparkles", "rbxasset://textures/particles/sparkles_main.dds", C(255, 242, 160), NumberSequence.new(.6, 0), NumberRange.new(.5, .8), NumberRange.new(4, 8))
local smokeFX = emitterPart("Smoke", "rbxasset://textures/particles/smoke_main.dds", C(80, 76, 72), NumberSequence.new(2, 7), NumberRange.new(1.5, 2.5), NumberRange.new(2, 5))
local puffFX = emitterPart("Puff", "rbxasset://textures/particles/smoke_main.dds", C(255, 255, 255), NumberSequence.new(1, 2.5), NumberRange.new(.35, .5), NumberRange.new(3, 6))
local fireFX = emitterPart("Fire", "rbxasset://textures/particles/fire_main.dds", C(255, 160, 60), NumberSequence.new(6, 14), NumberRange.new(.6, 1), NumberRange.new(10, 22))

------------------------------------------------------------------------------------------------
-- per-frame state
------------------------------------------------------------------------------------------------
local frame = {}
local function show(c, x, z, ry, y)
	c.on = true; c.x = x; c.z = z; c.ry = ry or 0; c.y = y or 0
	return c
end
local function ex(c, e, extra)
	local key = e .. (extra and ((extra.soot and "|soot" or "") .. (extra.bandage and "|band" or "")) or "")
	c.wantExpr = { e, extra, key }
	return c
end
local function prop(c, name, side, make)
	if not c.props[name] then
		local parts = make(c)
		c.props[name] = { parts = parts, on = false }
		for _, p in ipairs(parts) do p:SetAttribute("nkT", p.Transparency); p.Transparency = 1; for _, g in ipairs(p:GetChildren()) do if g:IsA("SurfaceGui") then g.Enabled = false end end end
	end
	c.props[name].want = true
	return c.props[name]
end
-- prop builders (film offsets converted to the attached part's local space)
local function heldSandwich(c) local m = sandwichModel(c.model, .85 * c.scale); local parts = {}
	local base = c.model["Right Arm"]; for _, p in ipairs(m:GetChildren()) do p.Anchored = false; p.Massless = true; table.insert(parts, p) end
	local pivot = m.PrimaryPart; local rel = {}; for _, p in ipairs(parts) do rel[p] = pivot.CFrame:ToObjectSpace(p.CFrame) end
	local off = CF(0, -1.15 * c.scale, -.55 * c.scale) * ANG(-PI / 2, 0, 0)
	for _, p in ipairs(parts) do weldTo(base, p, off * rel[p]) end
	return parts end
local function propBox(attachTo, size, color, cf, shape, mat) return function(c) return { attach(c, attachTo, size, color, cf, { Shape = shape, Material = mat }) } end end
local PROPS = {
	sw = heldSandwich,
	band = function(c) return { attach(c, "Head", V3(1.28, .25, 1.28), C(255, 59, 59), CF(0, .38, 0)), attach(c, "Head", V3(.12, .25, .9), C(255, 59, 59), CF(-.4, .38, .95) * ANG(0, -.5, 0)) } end,
	fakemus = propBox("Head", V3(.62, .14, .08), C(43, 26, 16), CF(0, -.28, -.66)),
	beret = function(c) return { attach(c, "Head", V3(.26, 1.6, 1.56), C(29, 29, 36), CF(.12, .96, .05) * ANG(0, 0, PI / 2 - .22), { Shape = Enum.PartType.Cylinder }) } end,
	curlmus = function(c) return { attach(c, "Head", V3(.45, .14, .1), C(43, 26, 16), CF(-.25, -.32, -.66) * ANG(0, 0, -.35)), attach(c, "Head", V3(.45, .14, .1), C(43, 26, 16), CF(.25, -.32, -.66) * ANG(0, 0, .35)) } end,
	cape = function(c) return { attach(c, "Torso", V3(2.4, 3.6, .15), C(214, 40, 40), CF(0, -.6, .65) * ANG(.15, 0, 0)), attach(c, "Torso", V3(2.4, .35, 1.3), C(255, 210, 63), CF(0, .95, 0)) } end,
	mic = function(c) return { attach(c, "Right Arm", V3(.14, .7, .14), C(34, 34, 34), CF(0, -1.1, -.3)), attach(c, "Right Arm", V3(.34, .34, .34), C(154, 154, 154), CF(0, -1.1, -.75), { Shape = Enum.PartType.Ball, Material = Enum.Material.Metal }) } end,
	bucket = function(c) return { attach(c, "Right Arm", V3(.8, 1, 1), C(143, 154, 166), CF(0, -1.4, 0) * ANG(0, 0, PI / 2), { Shape = Enum.PartType.Cylinder, Material = Enum.Material.Metal }) } end,
	pan = function(c) return { attach(c, "Right Arm", V3(.16, 1.5, 1.5), C(43, 43, 48), CF(0, -2.2, 0) * ANG(0, 0, 0), { Shape = Enum.PartType.Cylinder, Material = Enum.Material.Metal }), attach(c, "Right Arm", V3(.18, 1.1, .1), C(58, 36, 20), CF(0, -1.4, 0)) } end,
	purse = function(c) return { attach(c, "Right Arm", V3(.9, .7, .35), C(156, 47, 107), CF(0, -1.9, 0)), attach(c, "Right Arm", V3(.16, .12, .05), C(255, 210, 63), CF(0, -1.75, -.2), { Material = Enum.Material.Metal }) } end,
	chair = function(c) local t = {}
		for _, x in ipairs({ -.8, .8 }) do table.insert(t, attach(c, "Torso", V3(.1, 2.4, .1), C(185, 194, 204), CF(x, .6, -1.4) * ANG(.35, 0, 0), { Material = Enum.Material.Metal })); table.insert(t, attach(c, "Torso", V3(.1, 2.4, .1), C(185, 194, 204), CF(x, .6, -1.4) * ANG(-.35, 0, 0), { Material = Enum.Material.Metal })) end
		for i = 0, 3 do table.insert(t, attach(c, "Torso", V3(1.6, .12, .05), i % 2 == 0 and C(60, 179, 113) or C(124, 243, 177), CF(0, .2 + i * .25 - .6, -1.1))) end
		return t end,
	apron = function(c) local p = attach(c, "Torso", V3(1.6, 1.7, .02), C(255, 255, 255), CF(0, -.1, -.52)); p.Transparency = .999
		local g = torsoDecal({ model = { Torso = p } }, "apron"); g.Face = Enum.NormalId.Front; return { p } end,
}
local function hold(c, name) return prop(c, name, nil, PROPS[name]) end

-- poses (film convention: arm.x<0 raises forward; la.z>0 / ra.z<0 raises outward)
local function newPose() return { la = { 0, 0, 0 }, ra = { 0, 0, 0 }, ll = { 0, 0, 0 }, rl = { 0, 0, 0 }, head = { 0, 0, 0 }, tilt = { 0, 0 }, bob = 0, spin = { 0, 0 } } end
for _, c in ipairs(chars) do c.pose = newPose() end
local Pz = {}
function Pz.idle(c, t, amt) amt = amt or 1; local s = math.sin(t * 2.2 + #c.name); c.pose.bob = s * .04 * amt; c.pose.la[3] = .06 + s * .03; c.pose.ra[3] = -.06 - s * .03; c.pose.head[3] = s * .03 * amt end
function Pz.walk(c, t, sp, amt) sp = sp or 8; amt = amt or .7; local s = math.sin(t * sp); c.pose.ll[1] = s * amt; c.pose.rl[1] = -s * amt; c.pose.la[1] = -s * amt; c.pose.ra[1] = s * amt; c.pose.bob = math.abs(math.cos(t * sp)) * .2 end
function Pz.run(c, t, sp) Pz.walk(c, t, sp or 13, 1.1); c.pose.tilt[1] = .18 end
function Pz.cheer(c, t, k) k = k or 1; local w = math.sin(t * 14) * .15; c.pose.la[3] = lerp(0, 2.7, k) + w; c.pose.ra[3] = -lerp(0, 2.7, k) - w end
function Pz.armsFwd(c, k, spread) k = k or 1; spread = spread or .25; c.pose.la[1] = -1.35 * k; c.pose.ra[1] = -1.35 * k; c.pose.la[3] = -spread * k; c.pose.ra[3] = spread * k end
function Pz.point(c, k) c.pose.ra[1] = -1.55 * (k or 1) end
function Pz.jump(c, t, h, period) h = h or 1.4; period = period or .6; local p = (t % period) / period; c.y = (c.y or 0) + math.sin(p * PI) * h end

local function applyPose(c)
	local p, b, j = c.pose, c.base, c.j
	j["Right Shoulder"].C0 = b["Right Shoulder"] * ANG(p.ra[3], 0, -p.ra[1])
	j["Left Shoulder"].C0 = b["Left Shoulder"] * ANG(-p.la[3], 0, p.la[1])
	j["Right Hip"].C0 = b["Right Hip"] * ANG(0, 0, -p.rl[1])
	j["Left Hip"].C0 = b["Left Hip"] * ANG(0, 0, p.ll[1])
	j["Neck"].C0 = b["Neck"] * ANG(p.head[1], -p.head[3], p.head[2])
	j["RootJoint"].C0 = b["RootJoint"] * ANG(p.tilt[1], -(p.tilt[2] or 0), 0)
	local s = c.scale
	c.hrp.CFrame = CF(c.x, 3 * s + c.y + p.bob * s, c.z) * ANG(0, c.ry + PI, 0) * ANG(p.spin[1], 0, p.spin[2])
end

-- pools used per frame
local used = { nug = 0, sw = 0, debris = 0 }
local wantText = {}
local function takeNug() used.nug += 1; return pools.nug[used.nug] end
local function takeSw() used.sw += 1; return pools.sw[used.sw] end
local function takeDebris() used.debris += 1; return pools.debris[used.debris] end
local function text(name, color, size, pos, scaleK)
	local tp = textPop(name); tp.l.TextColor3 = color; local s = size * (scaleK or 1)
	tp.bb.Size = UDim2.fromScale(s * 2, s); tp.a.WorldPosition = pos; wantText[name] = true
end
local function nugCluster(pos, n, t, o)
	o = o or {}
	local r = rand(o.seed or 4)
	for i = 0, n - 1 do
		local m = takeNug(); if not m then return end
		local row, col = math.floor(i / 3), i % 3
		local delay = (o.stagger or 0) * i
		local k = back(clamp((t - delay) / .25))
		local drop = o.drop and (1 - eout(clamp((t - delay) / .3))) * 3 or 0
		local x = pos.X + (col - 1) * .55 + (r:NextNumber() - .5) * .1
		local y = pos.Y + row * .3 + drop
		local z = pos.Z + (row % 2) * .2 + (r:NextNumber() - .5) * .15
		local sc = (o.scale or 1) * k
		if t < delay or sc < .02 then m.CFrame = PARK else
			m.Size = V3(sc, sc, sc); m.CFrame = CF(x, y, z) * ANG(0, m:GetAttribute("yaw"), 0) end
	end
end

-- one-shot cues & timed emitters
local fired = {}
local function cue(id, cond, fn) if cond and not fired[id] then fired[id] = true; fn() end end
local function burst(fxo, pos, rate, dur)
	fxo.p.CFrame = CF(pos); fxo.pe.Rate = rate
	task.delay(dur, function() fxo.pe.Rate = 0 end)
end

------------------------------------------------------------------------------------------------
-- TIMELINE (same line timings as the film; camera keys = {t, px,py,pz, lx,ly,lz, fov, roll})
------------------------------------------------------------------------------------------------
local LINES = {
	{ 1, 3.0, 'In this town, saying "booyah" gets you a chicken sandwich.', nil, { "BOOYAH", "SANDWICH" }, .15 },
	{ 2, 3.4, "Everybody gets one. Mom, Dad, Grandma, even the dog.", nil, { "DOG" } },
	{ 3, 1.5, "Except me.", nil, { "ME" } },
	{ 4, 2.5, "When I say it... I get nuggets.", nil, { "NUGGETS" } },
	{ 5, 2.4, "Six-piece. Every time. No sauce.", nil, { "SAUCE" } },
	{ 6, 2.3, "Nugget Kid! Say it again!", "KID AT SCHOOL", { "NUGGET", "KID" } },
	{ 7, 1.5, "So I trained.", nil, { "TRAINED" } },
	{ 8, 2.3, "I tried a deep voice. Nuggets.", nil, { "NUGGETS" } },
	{ 9, 1.8, "An accent. Nuggets.", nil, { "NUGGETS" } },
	{ 10, 4.0, "A cape, a microphone and a fog machine. Twelve-piece. That was worse.", nil, { "TWELVE-PIECE", "WORSE" } },
	{ 11, 2.3, "Then came the Big Booyah Festival.", nil, { "BOOYAH", "FESTIVAL" } },
	{ 12, 3.2, "Once a year, the whole town says it at the exact same time.", nil, { "SAME" } },
	{ 13, 2.2, "Three... two... one...", "MAYOR", {} },
	{ 14, 1.5, "BOOYAH!", "EVERYONE", { "BOOYAH" } },
	{ 15, 1.6, "The sandwich machine shook.", nil, { "SHOOK" } },
	{ 16, 1.2, "It smoked.", nil, { "SMOKED" } },
	{ 17, 1.6, "It exploded.", nil, { "EXPLODED" } },
	{ 18, 2.3, "Sandwiches were gone. Forever.", nil, { "FOREVER" } },
	{ 19, 2.8, "Four thousand hungry people stood there in silence.", nil, { "SILENCE" } },
	{ 20, 3.2, 'Then my stomach growled, and I whispered, "...booyah."', nil, { "BOOYAH" } },
	{ 21, 2.1, "Six nuggets. Right in my hand.", nil, { "NUGGETS" } },
	{ 22, 1.8, "Every single head turned.", nil, { "TURNED" } },
	{ 23, 3.6, "By order of the town... that child now belongs to the people.", "MAYOR", { "BELONGS" } },
	{ 24, 1.9, "They came at me with buckets.", nil, { "BUCKETS" } },
	{ 25, 2.0, "Then a frying pan flew past my head.", nil, { "FRYING", "PAN" } },
	{ 26, 1.9, "Nobody touches my nugget!", "MOM", { "NUGGET" } },
	{ 27, 2.1, "Dad blocked the door with a lawn chair.", nil, { "LAWN", "CHAIR" } },
	{ 28, 2.4, "You laughed at my kid for eleven years!", "DAD", { "ELEVEN" } },
	{ 29, 2.4, "Grandma took out three grown men with her purse.", nil, { "PURSE" } },
	{ 30, 2.5, "I've been waiting for this since 1962.", "GRANDMA", { "1962" } },
	{ 31, 1.9, "My little sister bit the mayor.", nil, { "BIT" } },
	{ 32, 1.4, "...booyah.", "LITTLE SISTER", { "BOOYAH" } },
	{ 33, 2.6, "Now my family owns the only restaurant in town.", nil, { "RESTAURANT" } },
	{ 34, 1.9, "It's called Nugget Kid.", nil, { "NUGGET", "KID" } },
	{ 35, 2.0, "The line goes around the block.", nil, { "BLOCK" } },
	{ 36, 2.3, "Can I get sauce this time?", "MAYOR", { "SAUCE" } },
	{ 37, 2.1, "No.", nil, { "NO" } },
}
local KID = { 1.6, 1.0 }
local FAM = { { "mom", -1.6, 1.3 }, { "dad", -4.4, 1.7 }, { "gma", 4.6, 1.5 }, { "sis", -3.2, -.4 } }
local function K(t, a, fov, roll) return { t, a[1], a[2], a[3], a[4], a[5], a[6], fov, roll or 0 } end
local function mv(d, a, b, f0, f1, roll) return { keys = { K(0, a, f0, roll), K(d, b, f1 or f0, roll) } } end
local CAM = {
	[1] = mv(3.0, { 7, 4.6, 7, 0, 5, -10 }, { 3.2, 4.4, -1, 0, 4.8, -9 }, 46, 40),
	[2] = { keys = { K(0, { -8.5, 5.2, 17.5, -8.245, 4.2, 6 }, 42), K(3.4, { 6, 5.2, 17.5, 5.82, 4.2, 6 }, 42) } },
	[3] = mv(1.5, { -11.5, 5.4, 20.5, -10, 4.4, 12 }, { -11.0, 5.2, 18.6, -10, 4.5, 12 }, 34, 30),
	[4] = mv(2.5, { -1.8, 5.2, 3.2, 0, 4.9, -8 }, { -1.2, 5.0, 1.5, 0, 4.6, -7.8 }, 40, 36),
	[5] = { keys = { K(0, { 0, 9.2, -3.0, 0, 3.6, -5.8 }, 38), K(.9, { 0, 9.2, -3.0, 0, 3.6, -5.8 }, 38), K(1.6, { 0, 5.8, -1.2, 0, 4.9, -7.8 }, 34), K(2.4, { 0, 5.8, -1.2, 0, 4.9, -7.8 }, 34) } },
	[6] = mv(2.3, { 194, 7.0, 11, 200.5, 4.2, -6 }, { 194.8, 6.6, 9.6, 200.8, 4.4, -6 }, 44, 42),
	[7] = mv(1.5, { -198.6, 2.8, 8.5, -200, 4.6, 0 }, { -199.3, 3.2, 6.2, -200, 4.8, 0 }, 46, 42, -.12),
	[8] = mv(2.3, { -200, 5.4, 7.2, -200, 5.0, 0 }, { -200, 5.5, 6.4, -200, 5.2, 0 }, 44, 42),
	[9] = mv(1.8, { -203, 5.6, 6.5, -199, 5.0, -1 }, { -202.5, 5.6, 5.4, -199, 5.0, -1 }, 42, 40, .14),
	[10] = { keys = { K(0, { -195, 3, 13, -200, 5, 0 }, 44), K(2.0, { -198, 2.6, 9, -200, 5.5, 0 }, 40), K(2.0, { -198.8, 6.0, 8.0, -200, 5.6, 0 }, 42), K(4.0, { -199.4, 6.2, 7.0, -200, 5.8, 0 }, 40) } },
	[11] = { orbit = { 0, 2, 34, -.7, .25, 24, 13, 0, 5, -6, 46 } },
	[12] = { keys = { K(0, { -9, 6.8, -3.4, -3.6, 4.6, 10 }, 50), K(3.2, { 8, 6.8, -3.4, 3.2, 4.6, 10 }, 50) } },
	[13] = { lin = true, keys = { K(0, { .8, 4.4, 2.4, 0, 6.6, -7.6 }, 40), K(.72, { .8, 4.4, 1.536, 0, 6.6, -7.6 }, 40), K(.72, { .8, 4.4, -.1, 0, 6.6, -7.6 }, 40), K(1.44, { .8, 4.4, -.964, 0, 6.6, -7.6 }, 40),
		K(1.44, { .8, 4.4, -2.2, 0, 6.6, -7.6 }, 40), K(2.2, { .8, 4.4, -3.112, 0, 6.6, -7.6 }, 40) } },
	[14] = { keys = { K(0, { 0, 7.5, -6.5, 0, 4.2, 10 }, 62), K(1.5, { 0, 7.5, -6.5, 0, 4.2, 10 }, 56) } },
	[15] = mv(1.6, { -5, 3.5, -4, 0, 6.5, -16 }, { -3.8, 3.2, -6.5, 0, 6.8, -16 }, 46, 44),
	[16] = mv(1.2, { 13, 10, -11, -1, 10, -16.5 }, { 12, 10.5, -12, -1.5, 11, -16.5 }, 48, 46),
	[17] = mv(1.6, { 0, 5.5, 14, 0, 6.5, -16 }, { 0, 5.5, 14, 0, 6.5, -16 }, 50),
	[18] = mv(2.3, { 2, 28, -1, 0, 0, -16 }, { 1.5, 24, -4, 0, 0, -16 }, 50, 48),
	[19] = mv(2.8, { 0, 8.2, -7.5, 0, 4.5, 10 }, { 0, 7.6, -5.6, 0, 4.5, 10 }, 56, 54),
	[20] = mv(3.2, { 1.0, 5.2, -4.8, 1.6, 4.3, 1.0 }, { 1.2, 5.1, -3.6, 1.6, 4.4, 1.0 }, 38, 34),
	[21] = mv(2.1, { 3.4, 7.6, -4.4, 1.6, 4.0, -.6 }, { 2.6, 6.6, -3.2, 1.6, 4.1, -.8 }, 40, 34),
	[22] = mv(1.8, { 4.2, 7.2, -4.6, 0, 4.4, 10 }, { 3.8, 7.0, -3.8, 0, 4.4, 10 }, 54, 50),
	[23] = mv(3.6, { -1.5, 2.4, 1.5, 0, 6.6, -7.6 }, { -.6, 3.6, -2.4, 0, 6.8, -7.6 }, 44, 40, .08),
	[24] = { lin = true, keys = { K(0, { 14, 6.5, 18, 4, 3.2, 6 }, 48), K(1.9, { 22.55, 6.5, 18, 12.55, 3.2, 6 }, 48) } },
	[25] = mv(2.0, { 17.8, 5.4, 11.2, 13.2, 4.6, 6 }, { 17.2, 5.3, 11.0, 12.6, 4.6, 6 }, 46, 44),
	[26] = mv(1.9, { 10.6, 4.6, 9.8, 16, 4.6, 6 }, { 11.4, 4.6, 9.0, 16, 4.8, 6 }, 50, 46, -.08),
	[27] = mv(2.1, { 11.5, 7.5, -5.5, 16.5, 3.8, 5 }, { 12.2, 7.2, -4.2, 16.5, 4.0, 5 }, 50, 48),
	[28] = { keys = { K(0, { 13.0, 5.8, 10.2, 19, 3.9, 6 }, 40), K(1.4, { 13.6, 5.8, 9.4, 19, 4.0, 6 }, 38), K(1.4, { 17.6, 5.0, 4.0, 13.6, 4.9, 6.6 }, 34), K(2.4, { 17.0, 5.0, 4.6, 13.6, 5.0, 6.6 }, 32) } },
	[29] = mv(2.4, { 10, 6, 24, 12, 4.5, 10 }, { 9, 5.8, 22, 12, 4.5, 10 }, 44, 42),
	[30] = { orbit = { 10, 10, 6.2, .75, 1.25, 4.7, 4.7, 10, 5.2, 10, 38 } },
	[31] = mv(1.9, { 4, 4.5, 18, 4.5, 3.8, 8 }, { 4, 4.2, 16.5, 4.5, 3.8, 8 }, 44, 40),
	[32] = mv(1.4, { 4, 3.6, 11.2, 4, 3.75, 8 }, { 4, 3.6, 11.2, 4, 3.75, 8 }, 34),
	[33] = mv(2.6, { 0, 20, 18, 0, 9, -14 }, { 0, 7.6, 10, 0, 5.6, -12 }, 50, 50),
	[34] = mv(1.9, { -2.5, 9.5, 6, 0, 14, -17 }, { -1.5, 11, 2.5, 0, 14.2, -17 }, 50, 46),
	[35] = mv(2.0, { -30, 44, 34, 1, 0, 4 }, { -24, 50, 30, 1, 0, 4 }, 50, 50),
	[36] = mv(2.3, { 3.4, 5.9, -10.5, -.6, 4.8, -8.0 }, { 3.1, 5.8, -10.3, -.6, 4.9, -8.0 }, 42, 39),
	[37] = mv(2.1, { .6, 5.3, -4.6, .6, 4.5, -11.7 }, { .6, 5.3, -4.6, .6, 4.5, -11.7 }, 38),
}

local SHOTS, T0 = {}, {}
do
	local t = 0
	for _, L in ipairs(LINES) do
		local s = { id = L[1], t0 = t, d = L[2], text = L[3], who = L[4], hot = L[5], rate = L[6], cam = CAM[L[1]] }
		table.insert(SHOTS, s); T0[L[1]] = t; t += L[2]
	end
	table.insert(SHOTS, { id = 0, t0 = t, d = 2.2, endcard = true }); T0.final = t
end
local function T(id, off) return T0[id] + (off or 0) end
-- camera shake impacts {time, amplitude, duration} and white flashes {time, opacity, duration}
local IMPACTS = {
	{ T(4, 1.0), .08, .25 }, { T(8, 1.3), .12, .3 }, { T(9, .85), .1, .25 }, { T(10, 2.05), .2, .45 },
	{ T(14), .35, 1.3 }, { T(15), .06, 1.6 }, { T(16), .09, 1.2 }, { T(17, .12), 1.1, 1.2 },
	{ T(22, .3), .15, .35 }, { T(23, 1.3), .12, .4 }, { T(25, 1.05), .2, .35 }, { T(28, 1.4), .1, .3 },
	{ T(29, .45), .25, .3 }, { T(29, 1.0), .25, .3 }, { T(29, 1.55), .25, .3 }, { T(31, .45), .15, .3 }, { T(37, .9), .25, .35 },
}
local FLASHES = { { T(14), .55, .35 }, { T(17, .12), .95, .3 } }

------------------------------------------------------------------------------------------------
-- SHOT FUNCTIONS (t = seconds into the shot, p = 0..1)
------------------------------------------------------------------------------------------------
local want = {}
local function town(withMachine) want.town = true; want.famhouse = true; want.machine = withMachine ~= false end
local function rubble() want.machine = true; want.rubble = true; want.festival = true end
local function crowdSpot(i) local r = rand(100 + i); local row, col = math.floor(i / 8), i % 8
	return (col - 3.5) * 3.1 + (r:NextNumber() - .5) * 1.1 + (row % 2) * 1.4, row * 3.4 + 4.6 + (r:NextNumber() - .5) * .8 end
local function showCrowd(t, fn, from, to)
	from = from or 3; to = to or 40
	for i = from, to - 1 do
		local c = crowd[i + 1]; local x, z = crowdSpot(i - from)
		show(c, x, z, PI + (rand(i):NextNumber() - .5) * .3); Pz.idle(c, t + i)
		if fn then fn(c, i, x, z) end
	end
end
local function dazed(i) return PI + (rand(i * 13):NextNumber() - .5) * 2.6 end
local function bulbs(t, fast)
	for i, b in ipairs(machine.bulbs) do
		if fast then b.Color = ((i + math.floor(t * 16)) % 2 == 1) and C(255, 40, 40) or C(70, 0, 0)
		else b.Color = ((i + math.floor(t * 10)) % 3 == 0) and C(255, 80, 80) or C(255, 242, 160) end
	end
end

local S = {}
S[1] = function(t, p)
	mood("day"); town(); bulbs(t)
	local c = crowd[6]
	show(c, 0, t < .5 and lerp(-3.8, -7.6, t / .5) or -7.6, PI)
	if t < .5 then Pz.walk(c, t, 10); ex(c, "happy")
	elseif t < 1.15 then ex(c, "yell"); Pz.cheer(c, t, eout((t - .5) / .12)); Pz.jump(c, t - .5, 1.0, .55)
	else ex(c, "joy"); c.ry = lerp(PI, 0, eout((t - 1.15) / .3)); Pz.armsFwd(c, 1, .3); hold(c, "sw"); c.pose.bob = math.abs(math.sin(t * 8)) * .15 end
	if t > .7 and t < 1.15 then
		local s = takeSw(); local k = clamp((t - .7) / .45)
		local pos = V3(0, 3.2, -12.6):Lerp(V3(0, 7.6, -7.6), eout(k)) + V3(0, math.sin(k * PI) * 2.2, 0)
		s:PivotTo(CF(pos) * ANG(t * 5, t * 4, 0))
	end
	cue("s1spark", t > .7, function() burst(sparkleFX, V3(0, 3.4, -12.4), 80, .2) end)
	cue("s1spark2", t > 1.12, function() burst(sparkleFX, V3(0, 4.3, -5.8), 60, .15) end)
	local r = rand(77)
	for i = 7, 14 do
		local cc2 = crowd[i]; local side = i % 2 == 0 and -1 or 1
		show(cc2, side * (7 + r:NextNumber() * 7), -4 + r:NextNumber() * 10, -side * (.6 + r:NextNumber() * .5)); Pz.idle(cc2, t + i)
		hold(cc2, "sw"); cc2.pose.ra[1] = -1.2; ex(cc2, i % 3 == 0 and "chew" or "happy")
	end
end
S[2] = function(t, p)
	mood("day"); town()
	for _, e in ipairs({ { "mom", -6, .7 }, { "dad", -2, 1.25 }, { "gma", 2, 1.75 } }) do
		local c = cast[e[1]]; show(c, e[2], 6, 0); Pz.idle(c, t)
		if t > e[3] - .05 then hold(c, "sw") end
		c.pose.ra[1] = -1.3 * eout((t - e[3]) / .25)
		ex(c, t > e[3] and (e[1] == "gma" and "joy" or "happy") or "neutral")
		cue("s2" .. e[1], t > e[3] - .05, function() burst(sparkleFX, V3(e[2] - 1.4, 3, 7.6), 60, .15) end)
	end
	want.dog = { t = t, sw = t > 2.45 }
	cue("s2dog", t > 2.4, function() burst(sparkleFX, V3(5.6, 2.6, 8.4), 60, .15) end)
end
S[3] = function(t, p)
	mood("day"); town()
	local k = cast.kid; show(k, -10, 12, .35); Pz.idle(k, t, .3); ex(k, t < .25 and "neutral" or "sad")
	k.pose.la[1] = .15; k.pose.ra[1] = .15; k.pose.head[1] = t > .25 and .15 or 0
end
S[4] = function(t, p)
	mood("day"); town(); bulbs(t)
	local k = cast.kid; show(k, 0, -7.8, 0)
	if t < 1.1 then ex(k, t < .3 and "hopeful" or "yell"); Pz.cheer(k, t, eout((t - .25) / .15)); if t > .25 then Pz.jump(k, t - .25, 1, .5) end
	else ex(k, t < 1.5 and "shocked" or "deadpan"); Pz.armsFwd(k, eout((t - 1.1) / .15), .3) end
	if t > 1.0 then nugCluster(V3(0, 4.0, -5.7), 6, t - 1.0, { drop = true, stagger = .05, seed = 8 }) end
	cue("s4puff", t > 1.0, function() burst(puffFX, V3(0, 4.3, -5.6), 120, .1) end)
end
S[5] = function(t, p)
	mood("day"); town()
	local k = cast.kid; show(k, 0, -7.8, 0); Pz.armsFwd(k, 1, .3); ex(k, t > 1.4 and "sad" or "deadpan")
	nugCluster(V3(0, 4.0, -5.7), 6, 2, { seed = 8 })
	if t > .1 and t < .9 then text("x6", C(255, 210, 63), 1.4, V3(1.2, 5.1, -5.4)) end
end
S[6] = function(t, p)
	mood("indoor"); want.school = true
	local ox = 200
	local b = cast.bully; show(b, ox + 1.5, -5, -.25); ex(b, "laugh"); Pz.point(b, 1); b.pose.tilt[1] = -.08 + math.sin(t * 16) * .04; b.pose.ra[1] = -1.5 + math.sin(t * 16) * .06
	for i = 0, 2 do
		local c = crowd[21 + i]; show(c, ox - 3.5 + i * 3.4 + (i == 2 and 2 or 0), -9 - (i % 2) * 2, (i - 1) * .35); ex(c, "laugh")
		c.pose.la[3] = .5; c.pose.ra[3] = -.5; c.pose.tilt[1] = -.1 + math.sin(t * 15 + i) * .1; c.pose.tilt[2] = math.sin(t * 8 + i) * .05
	end
	local k = cast.kid; show(k, ox - 2, 2.5, PI * 1.04); ex(k, "sad"); k.pose.head[1] = .1
end
S[7] = function(t, p)
	mood("indoor"); want.bedroom = true
	local ox = -200; local k = cast.kid; show(k, ox, 0, 0); ex(k, "determined")
	if t > .35 then hold(k, "band") end
	k.pose.la[1] = -.6 + math.sin(t * 3) * .05; k.pose.la[3] = .9; k.pose.ra[1] = -.6; k.pose.ra[3] = -.9
	want.spot = { C(255, 224, 138), 4, V3(ox, 14, 6) }
end
S[8] = function(t, p)
	mood("indoor"); want.bedroom = true
	local ox = -200; local k = cast.kid; show(k, ox, 0, 0); hold(k, "band"); hold(k, "fakemus")
	if t < 1.25 then ex(k, "stern"); k.pose.head[1] = .25; k.pose.la[3] = .5; k.pose.ra[3] = -.5; k.pose.tilt[1] = -.06 else ex(k, "deadpan") end
	if t > 1.25 then nugCluster(V3(ox, 6.4, .2), 6, t - 1.25, { drop = true, stagger = .03, seed = 3, scale = 1.05 }) end
	cue("s8puff", t > 1.25, function() burst(puffFX, V3(ox, 7.3, 0), 120, .1) end)
	if t > 1.45 then text("BONK", C(255, 210, 63), 1.2, V3(ox + 1.7, 7.6, .4)) end
end
S[9] = function(t, p)
	mood("indoor"); want.bedroom = true
	local ox = -200; local k = cast.kid; show(k, ox + 1, -1, -.3); hold(k, "band"); hold(k, "beret"); hold(k, "curlmus")
	if t < .8 then ex(k, "sing"); k.pose.la[3] = 1.2; k.pose.la[1] = -.5; k.pose.ra[1] = -1.4; k.pose.ra[3] = .4; k.pose.head[3] = math.sin(t * 6) * .15
	else ex(k, "deadpan"); nugCluster(V3(ox + 1, 6.4, -.8), 6, t - .8, { drop = true, stagger = .03, seed = 6 }) end
	cue("s9puff", t > .8, function() burst(puffFX, V3(ox + 1, 7.3, -1), 120, .1) end)
end
S[10] = function(t, p)
	local ox = -200; want.bedroom = true
	local k = cast.kid; show(k, ox, 0, 0); hold(k, "band"); hold(k, "cape"); hold(k, "mic")
	if t < 2.0 then
		mood("night"); want.fog = true
		want.spot = { C(255, 79, 216), 8, V3(ox + math.sin(t * 2) * 5, 14, 6) }; want.fill = 3
		ex(k, t < 1.2 and "determined" or "yell"); k.pose.ra[1] = -2.4; k.pose.la[3] = t > 1.2 and 2.6 or 1.0
		if t > 1.2 then Pz.jump(k, t - 1.2, 1.6, .8) end
	else
		mood("indoor")
		ex(k, "deadpan"); k.pose.ra[1] = -.6
		nugCluster(V3(ox, 6.3, .3), 12, t - 2.0, { drop = true, stagger = .03, seed = 12, scale = 1.2 })
		if t > 2.15 and t < 3.0 then text("x12", C(255, 210, 63), 1.8, V3(ox + 2.6, 8.2, 0)) end
		if t > 2.1 and t < 2.5 then k.pose.tilt[2] = math.sin(t * 40) * .05 end
	end
	cue("s10puff", t > 2.0, function() burst(puffFX, V3(ox, 7.4, 0), 150, .12) end)
	if t > 2.9 then text("WORSE.", C(255, 93, 93), 1.6, V3(ox, 9.2, 0)) end
end
local function balloons(t) want.balloonT = t end
S[11] = function(t, p)
	mood("festival"); town(); want.festival = true; want.confetti = true; balloons(t)
	showCrowd(t, function(c, i) ex(c, i % 3 == 0 and "joy" or "happy"); if i % 4 == 0 then Pz.cheer(c, t + i, 1) end end)
	local m = cast.mayor; show(m, -2, -7.8, 0, 1.8); ex(m, "happy"); m.pose.ra[3] = -2.2 + math.sin(t * 8) * .2
end
S[12] = function(t, p)
	mood("festival"); town(); want.festival = true; want.confetti = true; balloons(t)
	local k = cast.kid; show(k, KID[1], KID[2], PI); ex(k, "hopeful"); Pz.idle(k, t)
	for _, f in ipairs(FAM) do local c = cast[f[1]]; show(c, f[2], f[3], PI); Pz.idle(c, t + f[2]); ex(c, "happy") end
	showCrowd(t, function(c, i) ex(c, i % 2 == 1 and "happy" or "hopeful"); c.pose.bob += math.abs(math.sin(t * 6 + i)) * .2 end, 3, 35)
end
S[13] = function(t, p)
	mood("festival"); town(); want.festival = true
	local m = cast.mayor; show(m, 0, -7.6, 0, 1.8); ex(m, "yell")
	local beat = math.min(2, math.floor(t / .72)); local bt = t - beat * .72
	m.pose.ra[1] = -2.6 - back(clamp(bt / .15)) * .2; m.pose.la[3] = .3
	text(({ "3", "2", "1" })[beat + 1], C(255, 210, 63), 2.2, V3(-2.4, 9.4, -6.6), back(clamp(bt / .15)))
end
S[14] = function(t, p)
	mood("festival"); town(); want.festival = true; want.confetti = true
	local k = cast.kid; show(k, KID[1], KID[2], PI); ex(k, "yell"); Pz.cheer(k, t, eout(t / .12)); Pz.jump(k, t, 1.3, .7)
	for _, f in ipairs(FAM) do local c = cast[f[1]]; show(c, f[2], f[3], PI); ex(c, "yell"); Pz.cheer(c, t + f[2], eout(t / .12)); Pz.jump(c, t + f[2] * .1, 1.2, .7) end
	showCrowd(t, function(c, i) ex(c, i % 2 == 1 and "yell" or "joy"); Pz.cheer(c, t + i, eout(t / .12)); Pz.jump(c, t + i * .07, 1.2, .7) end, 3, 40)
end
S[15] = function(t, p)
	mood("festival"); town(); want.festival = true; bulbs(t, true)
	local a = .12 + p * .25
	want.machineOffset = CF(math.sin(t * 47) * a, math.abs(math.sin(t * 29)) * a * .6, 0) * ANG(0, 0, math.sin(t * 38) * .03 * (1 + p))
end
S[16] = function(t, p)
	mood("festival"); town(); want.festival = true; bulbs(t, true)
	want.machineOffset = CF(math.sin(t * 52) * .3, 0, 0) * ANG(0, 0, math.sin(t * 41) * .05)
	want.smoke = V3(-2.5, 13.5, -17)
end
S[17] = function(t, p)
	mood("festival"); town(); want.festival = true
	local bt = t - .12
	if bt < 0 then want.machineOffset = CF(math.sin(t * 60) * .4, 0, 0); return end
	want.machine = true; want.rubble = true; want.machineBodyHidden = true
	cue("boom", true, function()
		local e = Instance.new("Explosion"); e.Position = V3(0, 5, -16); e.BlastRadius = 18; e.BlastPressure = 0; e.DestroyJointRadiusPercent = 0
		e.ExplosionType = Enum.ExplosionType.NoCraters; e.Parent = workspace
		burst(fireFX, V3(0, 5, -16), 300, .25); burst(smokeFX, V3(0, 6, -16), 80, .8)
	end)
	local r = rand(41)
	for i = 1, 30 do
		local d = takeDebris(); if not d then break end
		local a, v, up = r:NextNumber() * PI * 2, 10 + r:NextNumber() * 14, 10 + r:NextNumber() * 14
		d.CFrame = CF(math.cos(a) * v * bt, 4 + up * bt - 14 * bt * bt, -16 + math.sin(a) * v * bt * .7 + bt * 6) * ANG(bt * 9 + i, bt * 7, 0)
	end
	for i = 1, 8 do
		local s = takeSw(); local a, v = r:NextNumber() * PI * 2, 6 + r:NextNumber() * 8
		s:PivotTo(CF(math.cos(a) * v * bt, 7 + (12 + r:NextNumber() * 8) * bt - 12 * bt * bt, -16 + bt * 10 + math.sin(a) * 3 * bt) * ANG(bt * 8, bt * 5 + i, 0))
	end
end
S[18] = function(t, p)
	mood("aftermath"); town(); rubble(); want.machineBodyHidden = true; want.rubbleSmoke = true
	leaf.CFrame = CF(math.sin(t * 2.2) * 1.2, 8 - t * 2.2, -10) * ANG(math.sin(t * 3) * .8, t, 0); want.leaf = true
end
S[19] = function(t, p)
	mood("aftermath"); town(); rubble(); want.machineBodyHidden = true
	for _, f in ipairs(FAM) do local c = cast[f[1]]; show(c, f[2], f[3], PI); ex(c, "blank", { soot = true }) end
	local k = cast.kid; show(k, KID[1], KID[2], PI); ex(k, "blank", { soot = true })
	showCrowd(t, function(c, i) ex(c, i % 3 == 0 and "sad" or "blank", { soot = true }); c.pose.bob = 0; c.ry = dazed(i) end, 3, 40)
	tumble.CFrame = CF(lerp(-20, 20, p), 1 + math.abs(math.sin(t * 5)), -2.6) * ANG(t * 6, 0, -t * 6); want.tumble = true
end
S[20] = function(t, p)
	mood("aftermath"); town(); rubble(); want.machineBodyHidden = true
	local k = cast.kid; show(k, KID[1], KID[2], PI)
	local gr = t > .45 and t < 1.7
	if gr then k.pose.tilt[2] = math.sin(t * 40) * .03; text("GRRRR", C(255, 159, 28), .38, V3(KID[1] + .9, 3.9, KID[2] - 1.4)) end
	if t < .45 then ex(k, "blank", { soot = true })
	elseif t < 2.2 then ex(k, "sneaky", { soot = true }); k.pose.head[2] = math.sin((t - .45) * 3.6) * .55
	else ex(k, "whisper", { soot = true }); k.pose.ra[1] = -1.8; k.pose.ra[3] = .6 end
	k.pose.la[1] = gr and -.5 or 0
	local mom = cast.mom; show(mom, FAM[1][2], FAM[1][3], PI); ex(mom, "blank", { soot = true })
	showCrowd(t, function(c, i) ex(c, "blank", { soot = true }); c.pose.bob = 0; c.ry = dazed(i) end, 3, 20)
end
S[21] = function(t, p)
	mood("aftermath"); town(); rubble(); want.machineBodyHidden = true
	local k = cast.kid; show(k, KID[1], KID[2], PI); Pz.armsFwd(k, 1, .3); ex(k, t > .3 and "awe" or "whisper", { soot = true })
	nugCluster(V3(KID[1], 4.0, KID[2] - 1.85), 6, t - .05, { seed = 8, stagger = .06 })
	cue("s21spark", t > .05, function() burst(sparkleFX, V3(KID[1], 4.3, KID[2] - 1.85), 40, 1.8) end)
	want.glow = V3(KID[1], 5.5, KID[2] - 3)
end
S[22] = function(t, p)
	mood("aftermath"); town(); rubble(); want.machineBodyHidden = true
	local k = cast.kid; show(k, KID[1], KID[2], PI); Pz.armsFwd(k, 1, .3); ex(k, "shocked", { soot = true })
	nugCluster(V3(KID[1], 4.0, KID[2] - 1.85), 6, 2, { seed = 8 })
	local function face(c, x, z, i, extra)
		local delay = (i % 8) * .05 + math.floor(i / 8) * .07 + (extra or 0)
		local kk = eout(clamp((t - .12 - delay) / .1))
		local tgt = math.atan2(KID[1] - x, KID[2] - z)
		c.ry = lerp(dazed(i), tgt, kk); ex(c, kk > .5 and "shocked" or "blank", { soot = true }); c.pose.bob = 0
	end
	showCrowd(t, function(c, i, x, z) face(c, x, z, i) end, 3, 40)
	for j, f in ipairs(FAM) do local c = cast[f[1]]; show(c, f[2], f[3], 0); face(c, f[2], f[3], 40 + j, .02) end
end
S[23] = function(t, p)
	mood("tense"); town(); rubble(); want.machineBodyHidden = true; want.rubbleSmoke = true
	local m = cast.mayor; show(m, 0, -7.6, 0, 1.8); ex(m, t < 1.4 and "stern" or "furious", { soot = true })
	Pz.point(m, eout(clamp((t - 1.3) / .2))); if t < 1.3 then m.pose.la[1] = -.4; m.pose.la[3] = .2 end
	if t > 1.5 then m.pose.tilt[1] = math.sin(t * 20) * .01 end
end
S[24] = function(t, p)
	mood("tense"); town(); rubble(); want.machineBodyHidden = true
	local k = cast.kid; local kx = 8 + t * 4.5; show(k, kx, 6, PI * .5 - .9); ex(k, "scream", { soot = true }); Pz.run(k, t, 15)
	for i = 4, 16 do
		local c = crowd[i]; local r = rand(i * 3)
		show(c, kx - 6 - r:NextNumber() * 9, 6 + (r:NextNumber() - .5) * 9, PI * .5 + (r:NextNumber() - .5) * .3)
		Pz.run(c, t + i, 13); ex(c, i % 2 == 0 and "furious" or "angry", { soot = true }); hold(c, "bucket"); c.pose.ra[1] = -2.6 + math.sin(t * 13 + i) * .3
	end
end
local flyingPan = part({ Shape = Enum.PartType.Cylinder, Size = V3(.16, 1.5, 1.5), Color = C(43, 43, 48), Material = Enum.Material.Metal, CFrame = PARK, Parent = fx })
S[25] = function(t, p)
	mood("tense"); town(); rubble(); want.machineBodyHidden = true
	local k = cast.kid; show(k, 14, 6, PI * .5); ex(k, t < .9 and "scream" or "shocked", { soot = true }); k.pose.head[2] = t > .6 and -.5 or 0
	local pk = clamp((t - .35) / .8)
	if t > .35 and pk < 1 then flyingPan.CFrame = CF(lerp(20, 4, pk), 5.4, lerp(7.5, 6.2, pk)) * ANG(0, t * 18, .3); want.pan = true end
	local v = crowd[4]; show(v, 5.8, 6, PI * .5); ex(v, t > 1.05 and "shocked" or "furious", { soot = true }); hold(v, "bucket"); v.pose.ra[1] = -2.4
	if t > 1.05 then local fk = eout(clamp((t - 1.05) / .4)); v.pose.spin[2] = -fk * 1.5; v.x -= fk * 1.5; text("CLANG!", C(255, 210, 63), 1.4, V3(5.5, 7.6, 6)) end
end
S[26] = function(t, p)
	mood("tense"); town(); rubble(); want.machine = false
	local m = cast.mom; show(m, 16, 6, -PI * .5); ex(m, "furious"); hold(m, "pan")
	m.pose.ra[1] = -2.9 + math.sin(t * 6) * .1; m.pose.la[3] = .6; m.pose.la[1] = .2; m.pose.tilt[1] = -.05; m.pose.head[3] = math.sin(t * 9) * .04
end
S[27] = function(t, p)
	mood("tense"); town(); rubble()
	local d = cast.dad; show(d, 19, 6, -PI * .5); ex(d, "angry"); hold(d, "chair"); Pz.armsFwd(d, 1, .1); d.pose.tilt[1] = -.05; d.pose.tilt[2] = math.sin(t * 9) * .04
	local k = cast.kid; show(k, 19.8, 4.2, -PI * .5); ex(k, "scream", { soot = true })
	for i = 5, 12 do local c = crowd[i]; local r = rand(i)
		show(c, 13.5 - r:NextNumber() * 3 + math.sin(t * 10 + i) * .2, 2 + (i - 5) * 1.3, PI * .5); ex(c, "furious", { soot = true }); Pz.armsFwd(c, 1, -.2); c.pose.tilt[1] = .2; hold(c, "bucket") end
end
S[28] = function(t, p)
	mood("tense"); town(); rubble()
	local d = cast.dad; show(d, 19, 6, -PI * .5); ex(d, "furious"); hold(d, "chair"); Pz.armsFwd(d, 1, .1); d.pose.tilt[1] = -.05 + math.sin(t * 18) * .015
	local b = cast.bully; show(b, 13.6, 6.6, PI * .5); ex(b, t > 1.5 and "sad" or "shocked"); b.pose.head[1] = t > 1.5 and .25 or 0
end
S[29] = function(t, p)
	mood("tense"); town(); rubble(); want.machine = false
	local g = cast.gma; show(g, 10, 10, PI * .5); ex(g, "angry"); hold(g, "purse")
	g.pose.ra[1] = -1.4; g.pose.ra[3] = math.sin(t * 2.6 * PI * 2) * 1.6
	for i = 0, 2 do
		local c = crowd[i + 1]; local hit = .45 + i * .55; local z = 10 + (i - 1) * 3.2
		show(c, 14.5, z, -PI * .5)
		if t < hit then ex(c, "furious", { soot = true }); Pz.walk(c, t, 9); c.x = 14.5 - t * 1.5
		else local k = t - hit; ex(c, "shocked", { soot = true }); c.x = 14.5 - hit * 1.5 + k * 14; c.y = 6 * k - 9 * k * k + 3 * k; c.pose.spin = { k * 3, -k * 8 }
			if k < .4 then text(({ "BAM!", "POW!", "WHAP!" })[i + 1], C(255, 210, 63), 1.3, V3(12.5, 7, z)) end end
	end
end
S[30] = function(t, p)
	mood("tense"); town(); rubble()
	local g = cast.gma; show(g, 10, 10, PI * .5); ex(g, t < 1.0 and "smug" or "determined"); hold(g, "purse")
	g.pose.ra[1] = -.3; g.pose.ra[3] = -.2; g.pose.la[1] = -1.3; g.pose.la[3] = -.4
	if t < 1.0 then g.pose.head[3] = math.sin(t * 9) * .18 end
	if t > .2 and t < .55 then text("CRACK", C(255, 255, 255), .9, V3(12, 6.2, 9.4)) end
end
S[31] = function(t, p)
	mood("tense"); town(); rubble(); want.machine = false
	local m = cast.mayor; show(m, 4, 8, 0); ex(m, t < .5 and "furious" or "scream", { soot = true })
	local s = cast.sis
	if t > .45 then
		m.y = math.abs(math.sin((t - .45) * 9)) * 1.2; m.ry = math.sin((t - .45) * 7) * .45; m.pose.la[3] = 2.4; m.pose.ra[3] = -2.4
		show(s, m.x + math.sin(m.ry + 1.2) * 1.4, m.z + math.cos(m.ry + 1.2) * 1.4, m.ry + PI + 1.2, m.y + .2); Pz.armsFwd(s, 1, -.3); ex(s, "angry")
		text("CHOMP", C(255, 93, 93), 1.2, V3(5, 7.5, 8.5))
	else show(s, 8 - t * 6, 9.3, -PI * .7); ex(s, "determined"); Pz.run(s, t, 14) end
end
S[32] = function(t, p)
	mood("tense"); town(); rubble()
	local s = cast.sis; show(s, 4, 8, 0); ex(s, t < .8 and "chew" or "deadpan"); s.pose.head[3] = .08
end
local function apronFam(names) for _, n in ipairs(names) do hold(cast[n], "apron") end end
S[33] = function(t, p)
	mood("day"); town(false); want.restaurant = true
	for _, f in ipairs({ { "dad", -5.4, -8.4 }, { "mom", -2.4, -8.0 }, { "kid", .6, -7.8 }, { "gma", 3.6, -8.0 }, { "sis", 6.0, -7.6 } }) do
		local c = cast[f[1]]; show(c, f[2], f[3], 0); ex(c, f[1] == "kid" and "smug" or "happy")
		c.pose.la[1] = -1.0; c.pose.ra[1] = -1.0; c.pose.la[3] = -.75; c.pose.ra[3] = .75; hold(c, "apron")
	end
	cue("s33spark", true, function() burst(sparkleFX, V3(0, 14, -16), 30, 2.4) end)
end
S[34] = function(t, p)
	mood("day"); town(false); want.restaurant = true
	want.signOn = t > .3 and (t > .6 or math.floor(t * 30) % 2 == 1)
	want.bigNugSpin = t
	cue("s34spark", true, function() burst(sparkleFX, V3(0, 14, -16.5), 50, 1.7) end)
end
S[35] = function(t, p)
	mood("day"); town(false); want.restaurant = true; want.signOn = true
	local R = 14
	for i = 3, 39 do
		local c = crowd[i + 1]; local s = (i - 3) * 2.35
		local x, z, ry
		if s < 8 then x, z, ry = 0, -8.2 + s, PI else local th = (s - 8) / R; x = R * math.sin(th); z = (-.2 + R) - R * math.cos(th); ry = math.atan2(-math.cos(th), -math.sin(th)) end
		show(c, x, z, ry); Pz.idle(c, t + i); ex(c, i % 4 == 0 and "pleading" or "hopeful")
	end
	show(cast.mayor, 0, -8.4, PI); show(cast.kid, 0, -11.7, 0); hold(cast.kid, "apron")
end
S[36] = function(t, p)
	mood("day"); town(false); want.restaurant = true; want.signOn = true
	local m = cast.mayor; show(m, -.8, -8.3, PI - .6); ex(m, "pleading", { bandage = true })
	m.pose.la[1] = -.7; m.pose.ra[1] = -.7; m.pose.la[3] = -.4; m.pose.ra[3] = .4; m.pose.head[3] = math.sin(t * 2.5) * .08
	local k = cast.kid; show(k, .6, -11.7, -.1); ex(k, "deadpan"); k.pose.la[1] = -.5; k.pose.ra[1] = -.5; hold(k, "apron")
	for i = 4, 8 do local c = crowd[i]; show(c, -.8 + (i % 2) * .6, -8.3 + (i - 3) * 2.4, PI); Pz.idle(c, t + i); ex(c, "hopeful") end
end
S[37] = function(t, p)
	mood("day"); town(false); want.restaurant = true; want.signOn = true
	local k = cast.kid; show(k, .6, -11.7, 0); ex(k, "deadpan"); hold(k, "apron")
	want.shutter = ein(clamp((t - .9) / .16))
	k.pose.ra[1] = (t > .7 and t < 1.05) and -2.9 or 0
	if t > .95 and t < 1.4 then text("SLAM", C(255, 210, 63), 1.3, V3(2.2, 6.4, -9.1)) end
end
S[0] = function(t, p) mood("day"); town(false); want.restaurant = true; want.signOn = true; want.shutter = 1 end

------------------------------------------------------------------------------------------------
-- frame loop
------------------------------------------------------------------------------------------------
local lastWant = {}
local function setFlag(name, on, inst) if lastWant[name] ~= on then lastWant[name] = on; setVisible(inst, on) end end

local function renderAt(time)
	-- reset
	want = {}; wantText = {}; used.nug, used.sw, used.debris = 0, 0, 0
	for _, c in ipairs(chars) do c.on = false; c.pose = newPose(); c.wantExpr = nil; for _, pr in pairs(c.props) do pr.want = false end end
	-- find shot
	local s = SHOTS[#SHOTS]
	for _, sh in ipairs(SHOTS) do if time >= sh.t0 and time < sh.t0 + sh.d then s = sh; break end end
	local lt = time - s.t0
	S[s.id](lt, clamp(lt / s.d))
	-- sets
	setFlag("town", want.town == true, sets.town); setFlag("famhouse", want.famhouse == true, sets.famhouse)
	setFlag("festival", want.festival == true, sets.festival); setFlag("restaurant", want.restaurant == true, sets.restaurant)
	setFlag("school", want.school == true, sets.school); setFlag("bedroom", want.bedroom == true, sets.bedroom)
	setFlag("machineBody", want.machine == true and not want.machineBodyHidden, machine.body)
	setFlag("rubble", want.rubble == true and want.machine ~= false, machine.rubble)
	machine.body:PivotTo(machine.home * (want.machineOffset or CF()))
	machine.rubbleSmoke.Enabled = want.rubbleSmoke == true
	sets.confetti.Rate = want.confetti and 120 or 0
	bedroom.fog.Rate = want.fog and 25 or 0
	if want.spot then bedroom.spot.Color = want.spot[1]; bedroom.spot.Brightness = want.spot[2]; bedroom.spotPart.Position = want.spot[3] else bedroom.spot.Brightness = 0 end
	bedroom.fill.Brightness = want.fill or 0
	smokeFX.pe.Rate = want.smoke and 40 or smokeFX.pe.Rate
	if want.smoke then smokeFX.p.Position = want.smoke end
	if not want.smoke and s.id ~= 17 then smokeFX.pe.Rate = 0 end
	if want.balloonT then for _, b in ipairs(sets.balloons) do b.p.Position = b.base + V3(0, math.sin(want.balloonT * 1.5 + b.i) * .5, 0) end end
	local sl = sets.rsign:FindFirstChildOfClass("SurfaceLight"); if sl then sl.Enabled = want.signOn == true end
	if want.bigNugSpin then sets.bigNug.CFrame = CF(7.4, 15.6 + math.sin(want.bigNugSpin * 4) * .3, -16.6) * ANG(0, want.bigNugSpin * 1.5, 0) end
	local sh = want.shutter or 0
	sets.shutter.Size = V3(10, math.max(.01, 4.4 * sh), .2); sets.shutter.Position = V3(0, sets.shutterTop - 2.2 * sh, -16 + 6.6)
	if sh <= .01 then sets.shutter.Transparency = 1 elseif want.restaurant then sets.shutter.Transparency = 0 end
	if want.dog then
		local dt = want.dog.t
		local pv = CF(5.6, want.dog.sw and math.abs(math.sin(dt * 9)) * .3 or 0, 6.3) * ANG(0, -.2 + PI, 0)
		dog.model:PivotTo(pv); dog.tail.CFrame = pv * CF(0, 2.1, 1.55) * ANG(0, math.sin(dt * 22) * .6, 0)
		if want.dog.sw then dog.sw:PivotTo(pv * CF(0, 2.0, -2.3) * ANG(0, 0, math.sin(dt * 9) * .12)) else dog.sw:PivotTo(PARK) end
	elseif dog.model:GetPivot() ~= PARK then dog.model:PivotTo(PARK); dog.sw:PivotTo(PARK) end
	if want.glow then glow.Position = want.glow; glowLight.Enabled = true else glowLight.Enabled = false end
	if not want.tumble then tumble.CFrame = PARK end
	if not want.leaf then leaf.CFrame = PARK end
	if not want.pan then flyingPan.CFrame = PARK end
	-- characters
	for _, c in ipairs(chars) do
		if c.on then
			applyPose(c)
			local we = c.wantExpr or { "neutral", nil, "neutral" }
			if c.ek ~= we[3] then
				c.ek = we[3]
				local f = table.clone(c.flags); if we[2] then for k2, v in pairs(we[2]) do f[k2] = v end end
				drawFace(c.faceGui, we[1], f)
			end
		elseif c.hrp.CFrame ~= PARK then c.hrp.CFrame = PARK end
		for _, pr in pairs(c.props) do
			local on = pr.want and c.on
			if pr.on ~= on then pr.on = on; for _, pp in ipairs(pr.parts) do pp.Transparency = on and pp:GetAttribute("nkT") or 1; for _, g in ipairs(pp:GetChildren()) do if g:IsA("SurfaceGui") then g.Enabled = on end end end end
		end
	end
	-- pools
	for i = used.nug + 1, #pools.nug do if pools.nug[i].CFrame ~= PARK then pools.nug[i].CFrame = PARK end end
	for i = used.sw + 1, #pools.sw do pools.sw[i]:PivotTo(PARK) end
	for i = used.debris + 1, #pools.debris do if pools.debris[i].CFrame ~= PARK then pools.debris[i].CFrame = PARK end end
	for name, tp in pairs(pools.text) do tp.bb.Enabled = wantText[name] == true end
end

------------------------------------------------------------------------------------------------
-- publish timeline for the camera LocalScript, wait for a client, start
------------------------------------------------------------------------------------------------
local shared = ReplicatedStorage:FindFirstChild("NuggetKid") or Instance.new("Folder")
shared.Name = "NuggetKid"; shared.Parent = ReplicatedStorage
local ready = shared:FindFirstChild("ClientReady") or Instance.new("RemoteEvent"); ready.Name = "ClientReady"; ready.Parent = shared
local startValue = shared:FindFirstChild("StartTime") or Instance.new("NumberValue"); startValue.Name = "StartTime"; startValue.Value = 0; startValue.Parent = shared
local data = shared:FindFirstChild("Timeline") or Instance.new("StringValue"); data.Name = "Timeline"; data.Parent = shared
local pub = {}
for _, s in ipairs(SHOTS) do table.insert(pub, { id = s.id, t0 = s.t0, d = s.d, text = s.text, who = s.who, hot = s.hot, rate = s.rate, cam = s.cam, endcard = s.endcard }) end
data.Value = HttpService:JSONEncode({ shots = pub, impacts = IMPACTS, flashes = FLASHES, total = T0.final + 2.2, preroll = PREROLL, soundtrack = SOUNDTRACK_ID })

-- park everything and hide all sets until the film starts
renderAt(0)
for _, c in ipairs(chars) do c.hrp.CFrame = PARK end

local started = false
local function start()
	if started then return end
	started = true
	startValue.Value = workspace:GetServerTimeNow() + PREROLL
	local conn
	conn = RunService.Heartbeat:Connect(function()
		local t = workspace:GetServerTimeNow() - startValue.Value
		if t < 0 then renderAt(0) return end
		renderAt(math.min(t, T0.final + 2.19))
	end)
end
ready.OnServerEvent:Connect(start)
print(("[NuggetKid] built %d characters; waiting for the camera client"):format(#chars))
