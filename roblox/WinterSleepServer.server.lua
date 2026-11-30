--[[
  WINTER SLEEP  ("In my town" #4)  -  SERVER SCRIPT
  Put this Script in ServerScriptService. Put WinterSleepCamera in StarterPlayer > StarterPlayerScripts.

  What it does
    * Future lighting + per-shot lighting presets (dusk, day, night, basement, resort, sunset, blizzard)
    * Builds every set out of bright Parts (town + mountains, operating room, mayor's office,
      candy shop / candy bank, bedroom, basement + elevator, underground resort, Grandma's living room)
    * Spawns the R6 cast with HumanoidDescriptions using FREE catalog items made by Roblox,
      plus part-built costume pieces (helmets, vests, scrubs, hair) and GUI faces with 14 expressions
    * Plays the 36-shot script on a shared clock: blocking, poses, props and face changes are
      timed to every line. Camera, captions, pre-roll and shake live in the LocalScript.

  Clock: ReplicatedStorage attribute "WS_Start" = server time when shot 1 begins.
  The 3-second black pre-roll is the gap between publishing WS_Start and that moment.
]]

local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

Players.CharacterAutoLoads = false -- nobody spawns; the camera script drives the view

local PREROLL = 3
local LOAD_BUFFER = 1.5 -- extra seconds for catalog assets to stream before the pre-roll starts

-- Shot durations (seconds). MUST match the LocalScript's DUR table.
local DUR = {2.2,1.9,1.9,2.3,1.6,2.3,2.4,2.2,2.8,2.7,3.0,3.0,2.3,2.0,2.6,2.3,3.0,2.7,1.4,3.0,2.6,2.8,3.0,2.2,3.0,2.8,2.9,3.0,2.0,1.8,2.1,2.6,1.8,2.0,1.8,2.4}
local END_CARD = 1.6

-- Set origins (each set is built around its own x offset, like a film backlot)
local OX = { town = 0, OR = 200, office = 300, shop = 400, bed = 500, base = 600, living = 700, resort = 1000 }

-- FREE catalog items created by Roblox (looked up in the Roblox catalog; all priced 0)
local CAT = {
	-- classic Shirts
	RobloxJacket = 607785314, DenimHoodie = 398633584, BluePlaid = 398635081, PastelJacket = 398634295,
	Motorcycle = 144076358, GreenJersey = 382538059, PizzaShirt = 4047884939, GuitarTee = 4047884046,
	PurpleTeal = 4047886060, GreyStriped = 144076436, LovePizza = 382537085, TealShirt = 382537702,
	SimplePattern = 3670737444,
	-- classic Pants
	BlackJeansWhite = 398633812, BeautifulJeans = 398634487, SkaterPants = 398635338, DarkGreenJeans = 144076760,
	JeanShortsWhite = 382537950, BlackJeansSneakers = 382538503, BlackJeans = 382537569, JeanShorts = 382537806,
	-- accessories
	DownToEarthHair = 1772336109, BaseballCap = 607702162, RedCap = 48474313, Visor = 2646473721,
	RLogoCap = 417457461, MysteryHood = 617605556,
	Aviators = 376526673, OrangeShades = 376527500, JadeNecklace = 376527115,
}

-------------------------------------------------------------------------------- utilities
local function clamp(x, a, b) return math.clamp(x, a or 0, b or 1) end
local function lerp(a, b, t) return a + (b - a) * t end
local function seg(t, a, b) return clamp((t - a) / (b - a)) end
local function easeOut(t) t = clamp(t) return 1 - (1 - t) ^ 3 end
local function easeInOut(t) t = clamp(t) if t < 0.5 then return 4 * t * t * t end return 1 - (-2 * t + 2) ^ 3 / 2 end
local function backOut(t) t = clamp(t) local c1, c3 = 1.70158, 2.70158 return 1 + c3 * (t - 1) ^ 3 + c1 * (t - 1) ^ 2 end
local function hash(n) local s = math.sin(n * 127.1 + 311.7) * 43758.5453 return s - math.floor(s) end
local C3 = Color3.fromHex

local World = Instance.new("Folder") World.Name = "WinterSleepWorld" World.Parent = workspace

local function part(parent, size, cf, color, opts)
	opts = opts or {}
	local p = Instance.new(opts.class or "Part")
	p.Anchored = opts.anchored ~= false
	p.CanCollide = false
	p.CastShadow = opts.shadow ~= false
	p.Size = size
	p.CFrame = cf
	p.Color = typeof(color) == "string" and C3(color) or color
	p.Material = opts.mat or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth p.BottomSurface = Enum.SurfaceType.Smooth
	if opts.shape then p.Shape = opts.shape end
	if opts.transparency then p.Transparency = opts.transparency end
	if opts.reflect then p.Reflectance = opts.reflect end
	if opts.name then p.Name = opts.name end
	p.Parent = parent
	return p
end
local function at(x, y, z) return CFrame.new(x, y, z) end
local function cyl(parent, radius, height, cf, color, opts) -- vertical cylinder
	opts = opts or {} opts.shape = Enum.PartType.Cylinder
	return part(parent, Vector3.new(height, radius * 2, radius * 2), cf * CFrame.Angles(0, 0, math.pi / 2), color, opts)
end
local function ball(parent, r, cf, color, opts) opts = opts or {} opts.shape = Enum.PartType.Ball return part(parent, Vector3.new(r * 2, r * 2, r * 2), cf, color, opts) end
local function light(parent, kind, props)
	local l = Instance.new(kind) for k, v in pairs(props) do l[k] = v end l.Parent = parent return l
end
-- sign: a thin part whose Front face points along `normal`, with centred text
local function sign(parent, w, h, pos, normal, text, bg, fg, opts)
	opts = opts or {}
	local p = part(parent, Vector3.new(w, h, 0.15), CFrame.lookAt(pos, pos + normal), bg or "#ffffff", { transparency = bg and 0 or 1, shadow = false })
	local g = Instance.new("SurfaceGui") g.Face = Enum.NormalId.Front g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud g.PixelsPerStud = 60 g.LightInfluence = opts.glow and 0 or 0.6 g.Parent = p
	local t = Instance.new("TextLabel") t.Size = UDim2.fromScale(1, 1) t.BackgroundTransparency = 1 t.Text = text t.TextScaled = true t.RichText = true
	t.Font = opts.font or Enum.Font.FredokaOne t.TextColor3 = C3(fg or "#222222") t.Parent = g
	local pad = Instance.new("UIPadding") pad.PaddingLeft = UDim.new(0.04, 0) pad.PaddingRight = UDim.new(0.04, 0) pad.PaddingTop = UDim.new(0.08, 0) pad.PaddingBottom = UDim.new(0.08, 0) pad.Parent = t
	return p, t
end
local function group(name, parent) local m = Instance.new("Model") m.Name = name m.Parent = parent or World return m end
local function setVisible(inst, on)
	for _, d in ipairs(inst:GetDescendants()) do
		if d:IsA("BasePart") then
			if d:GetAttribute("baseT") == nil then d:SetAttribute("baseT", d.Transparency) end
			d.Transparency = on and d:GetAttribute("baseT") or 1
		elseif d:IsA("SurfaceGui") or d:IsA("Fire") or d:IsA("ParticleEmitter") or d:IsA("Light") then
			d.Enabled = on
		end
	end
	if inst:IsA("BasePart") then
		if inst:GetAttribute("baseT") == nil then inst:SetAttribute("baseT", inst.Transparency) end
		inst.Transparency = on and inst:GetAttribute("baseT") or 1
	end
end

-------------------------------------------------------------------------------- lighting
pcall(function() Lighting.Technology = Enum.Technology.Future end) -- if Studio refuses, set Lighting > Technology = Future by hand
Lighting.GlobalShadows = true
Lighting.EnvironmentDiffuseScale = 1
Lighting.EnvironmentSpecularScale = 1
Lighting.ShadowSoftness = 0.25
local atmo = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere", Lighting)
local bloom = Lighting:FindFirstChildOfClass("BloomEffect") or Instance.new("BloomEffect", Lighting)
bloom.Intensity = 0.6 bloom.Size = 30 bloom.Threshold = 1.6
local cc = Lighting:FindFirstChildOfClass("ColorCorrectionEffect") or Instance.new("ColorCorrectionEffect", Lighting)
local rays = Lighting:FindFirstChildOfClass("SunRaysEffect") or Instance.new("SunRaysEffect", Lighting)
rays.Intensity = 0.06 rays.Spread = 0.6

local ENV = {
	dusk     = { clock = 17.75, bright = 2.2, amb = "#3b3355", out = "#8a7fb8", top = "#ffb37a", atmoC = "#c7a2c0", dens = 0.32, haze = 1.6, sat = 0.12, tint = "#fff1f4" },
	day      = { clock = 13.2,  bright = 3.2, amb = "#5a6270", out = "#aab8cc", top = "#fff4de", atmoC = "#e6f6ff", dens = 0.25, haze = 0.6, sat = 0.18, tint = "#ffffff" },
	melt     = { clock = 12.0,  bright = 3.6, amb = "#606878", out = "#b8c6d8", top = "#fff1cf", atmoC = "#f2fbff", dens = 0.22, haze = 0.4, sat = 0.2,  tint = "#fffdf5" },
	inside   = { clock = 13.0,  bright = 2.6, amb = "#6b6359", out = "#a89f91", top = "#fff1d6", atmoC = "#ffffff", dens = 0.0,  haze = 0,   sat = 0.15, tint = "#ffffff" },
	night    = { clock = 0.5,   bright = 0.6, amb = "#2a3050", out = "#3b4a78", top = "#9fb3ff", atmoC = "#1c2541", dens = 0.0,  haze = 0,   sat = 0.05, tint = "#e8ecff" },
	morning  = { clock = 8.2,   bright = 2.4, amb = "#5e5448", out = "#c9b8a6", top = "#ffd8a8", atmoC = "#fff6e6", dens = 0.0,  haze = 0,   sat = 0.12, tint = "#fffaf0" },
	base     = { clock = 0.5,   bright = 0.2, amb = "#22222c", out = "#30344a", top = "#7d8bbd", atmoC = "#0d0d12", dens = 0.0,  haze = 0,   sat = 0.0,  tint = "#fff3e6" },
	resort   = { clock = 13.0,  bright = 3.4, amb = "#6a6252", out = "#d9c9a6", top = "#fff3d1", atmoC = "#c9ecff", dens = 0.2,  haze = 0.3, sat = 0.25, tint = "#ffffff" },
	hero     = { clock = 17.95, bright = 2.6, amb = "#3a2e5a", out = "#ff9a7a", top = "#ff9a5a", atmoC = "#e88a6a", dens = 0.35, haze = 2.0, sat = 0.2,  tint = "#fff0e6" },
	blizzard = { clock = 12.5,  bright = 1.4, amb = "#7a8290", out = "#c8d0dc", top = "#ffffff", atmoC = "#cfd6df", dens = 0.62, haze = 0,   sat = -0.15, tint = "#f2f6ff" },
	fireside = { clock = 20.5,  bright = 0.4, amb = "#3a2418", out = "#5a3a28", top = "#ffd8a8", atmoC = "#2a1a10", dens = 0.0,  haze = 0,   sat = 0.1,  tint = "#fff0dc" },
}
local currentEnv
local function setEnv(name)
	if currentEnv == name then return end
	currentEnv = name
	local e = ENV[name]
	Lighting.ClockTime = e.clock Lighting.Brightness = e.bright
	Lighting.Ambient = C3(e.amb) Lighting.OutdoorAmbient = C3(e.out) Lighting.ColorShift_Top = C3(e.top)
	atmo.Color = C3(e.atmoC) atmo.Decay = C3(e.atmoC) atmo.Density = e.dens atmo.Haze = e.haze atmo.Glare = e.haze > 1 and 1.5 or 0.2 atmo.Offset = 0.1
	cc.Saturation = e.sat cc.TintColor = C3(e.tint) cc.Contrast = 0.05
end

-------------------------------------------------------------------------------- sets
local SET = {}
local function pine(parent, x, z, s)
	local m = group("Pine", parent)
	part(m, Vector3.new(0.8, 2, 0.8) * s, at(x, 1 * s, z), "#6b4226", { mat = Enum.Material.Wood })
	for i = 0, 2 do
		local w = (4.6 - i * 1.2) * s
		part(m, Vector3.new(w, 1.6 * s, w), at(x, (2.6 + i * 1.5) * s, z) * CFrame.Angles(0, math.rad(45 * i), 0), "#2d6a4f")
		part(m, Vector3.new(w * 0.62, 0.35 * s, w * 0.62), at(x, (3.5 + i * 1.5) * s, z) * CFrame.Angles(0, math.rad(45 * i), 0), "#f4f8ff", { mat = Enum.Material.Snow })
	end
end
local function mountain(parent, x, z, h, w, rock)
	local layers = 7
	for i = 0, layers - 1 do
		local k = 1 - i / layers
		local snow = i >= layers - 2
		part(parent, Vector3.new(w * k, h / layers, w * k * 0.9), at(x, -1 + h / layers * (i + 0.5), z) * CFrame.Angles(0, math.rad(45 + hash(x + i) * 10), 0),
			snow and "#f6f9ff" or rock, { mat = snow and Enum.Material.Snow or Enum.Material.Slate, shadow = false })
	end
end
local function house(parent, x, z, facing, wall, roof, door)
	local m = group("House", parent)
	part(m, Vector3.new(8, 6, 7), at(x, 3, z), wall, { mat = Enum.Material.WoodPlanks })
	for s = -1, 1, 2 do -- gable roof from two tilted slabs, ridge along z
		part(m, Vector3.new(5.6, 0.5, 8), at(x + s * 2.15, 7.4, z) * CFrame.Angles(0, 0, -s * math.rad(38)), roof)
		part(m, Vector3.new(5.7, 0.3, 8.2), at(x + s * 2.15, 7.75, z) * CFrame.Angles(0, 0, -s * math.rad(38)), "#f7fbff", { mat = Enum.Material.Snow })
	end
	part(m, Vector3.new(8, 3.2, 0.3), at(x, 7.4, z + 3.6), wall) part(m, Vector3.new(8, 3.2, 0.3), at(x, 7.4, z - 3.6), wall)
	part(m, Vector3.new(1.2, 3, 1.2), at(x + 2.2, 9, z + 1.5), "#8d5a3b", { mat = Enum.Material.Brick })
	local fx = x + facing * 4.05
	part(m, Vector3.new(0.2, 3.2, 1.8), at(fx, 1.6, z), door)
	local wins = {}
	for _, dz in ipairs({ -2.3, 2.3 }) do
		local w = part(m, Vector3.new(0.15, 1.6, 1.6), at(fx, 3.4, z + dz), "#ffe8a3", { mat = Enum.Material.Neon, shadow = false })
		table.insert(wins, w)
		part(m, Vector3.new(0.3, 0.25, 2.0), at(fx + facing * 0.05, 2.5, z + dz), "#f7fbff", { mat = Enum.Material.Snow })
	end
	m:SetAttribute("chimX", x + 2.2) m:SetAttribute("chimZ", z + 1.5)
	return m, wins
end

local function buildTown()
	local S = group("Town")
	local d = {}
	part(S, Vector3.new(600, 1, 600), at(0, -0.5, 0), "#eef4fb", { mat = Enum.Material.Snow, shadow = false })
	part(S, Vector3.new(9, 0.06, 160), at(0, 0.03, -20), "#cdd6e2", { mat = Enum.Material.Ice })
	for s = -1, 1, 2 do part(S, Vector3.new(2.4, 0.3, 160), at(s * 5.7, 0.15, -20), "#dfe7f1", { mat = Enum.Material.Snow }) end
	local pal = { { "#4e79c4", "#7a2e2e", "#e9c46a" }, { "#e76f51", "#3d405b", "#2a9d8f" }, { "#8ac926", "#5a3e2b", "#ff595e" }, { "#9b5de5", "#2b2d42", "#ffd23f" }, { "#f4a261", "#264653", "#e63946" },
		{ "#2a9d8f", "#6d2e46", "#f6bd60" }, { "#ef476f", "#2b2d42", "#06d6a0" }, { "#118ab2", "#5f0f40", "#ffd166" }, { "#ffb703", "#3a2e39", "#219ebc" }, { "#90be6d", "#432818", "#f94144" } }
	d.houses, d.windows = {}, {}
	local i = 0
	for _, z in ipairs({ 24, 12, 0, -12, -24 }) do
		for s = -1, 1, 2 do
			i = i + 1
			local h, w = house(S, s * 12, z, -s, pal[i][1], pal[i][2], pal[i][3])
			table.insert(d.houses, h) for _, ww in ipairs(w) do table.insert(d.windows, { part = ww, idx = i }) end
		end
	end
	-- icicles + sliding snow slab on the house at (-12, 12)
	d.icicles = {}
	for k = 0, 13 do
		local L = 0.6 + hash(k) * 1.4
		table.insert(d.icicles, part(S, Vector3.new(0.25, L, 0.25), at(-7.25, 5.6 - L / 2, 8.4 + k * 0.55), "#cfefff", { mat = Enum.Material.Ice, transparency = 0.2 }))
	end
	d.slab = part(S, Vector3.new(1.4, 0.5, 8.2), at(-8.4, 7.2, 12) * CFrame.Angles(0, 0, -0.62), "#f7fbff", { mat = Enum.Material.Snow })
	d.drops = {} for k = 0, 5 do table.insert(d.drops, ball(S, 0.09, at(-7.25, 5, 9 + k * 1.3), "#bfe9ff", { mat = Enum.Material.Glass, transparency = 0.2 })) end
	-- town hall
	local hz = -50
	part(S, Vector3.new(22, 10, 12), at(0, 5.6, hz), "#e8dcc8", { mat = Enum.Material.Limestone })
	for k = 0, 3 do part(S, Vector3.new(30 - k * 2, 0.5, 4 - k * 0.2), at(0, 0.25 + k * 0.5, hz + 7.5 + (3 - k) * 0.8), "#d6ccbd", { mat = Enum.Material.Limestone }) end
	for x = -8, 8, 4 do cyl(S, 0.6, 9, at(x, 6.5, hz + 6.6), "#f6f1e9", { mat = Enum.Material.Marble }) end
	part(S, Vector3.new(23, 0.8, 3), at(0, 10.8, hz + 6.4), "#f6f1e9")
	part(S, Vector3.new(23, 4.2, 12.5), at(0, 12.8, hz), "#7a2e2e")
	part(S, Vector3.new(5, 7, 5), at(0, 17, hz - 1), "#e8dcc8", { mat = Enum.Material.Limestone })
	part(S, Vector3.new(4.2, 3, 4.2), at(0, 21.6, hz - 1) * CFrame.Angles(0, math.rad(45), 0), "#7a2e2e")
	d.hallClock = sign(S, 3.4, 3.4, Vector3.new(0, 18, hz + 1.6), Vector3.new(0, 0, 1), "🕛", "#fffaf0", "#2b2d42")
	sign(S, 9, 1.6, Vector3.new(0, 11.6, hz + 7.95), Vector3.new(0, 0, 1), "TOWN HALL", "#f6f1e9", "#2b2d42")
	part(S, Vector3.new(3.4, 5.5, 0.3), at(0, 3.6, hz + 6.05), "#6b3f1d", { mat = Enum.Material.Wood })
	-- lamp posts (PointLights glow nicely in Future lighting)
	d.lamps = {}
	for z = 30, -45, -12 do for s = -1, 1, 2 do
		cyl(S, 0.18, 6, at(s * 6.6, 3, z), "#2b2d42")
		local b = part(S, Vector3.new(0.6, 0.6, 0.6), at(s * 6.6, 6.3, z), "#fff1b8", { mat = Enum.Material.Neon, shadow = false })
		table.insert(d.lamps, light(b, "PointLight", { Color = C3("#ffd36e"), Range = 14, Brightness = 1.2, Shadows = true }))
		part(S, Vector3.new(1, 0.2, 1), at(s * 6.6, 6.85, z), "#f7fbff", { mat = Enum.Material.Snow })
	end end
	for k = 0, 39 do local s = (k % 2 == 1) and 1 or -1 pine(S, s * (20 + hash(k) * 30), 40 - k * 3.3 + hash(k + 3) * 3, 0.9 + hash(k + 8) * 0.8) end
	for k = 0, 69 do pine(S, -120 + hash(k + 500) * 240, -95 - hash(k + 501) * 25, 1.4 + hash(k + 502) * 1.2) end
	for k = 0, 23 do ball(S, 1.4, at(((k % 2 == 1) and 1 or -1) * 7.6, -0.4, 30 - k * 3.2), "#f4f8ff", { mat = Enum.Material.Snow }).Size = Vector3.new(2.6, 1.3, 4) end
	-- mountain ranges
	local M = group("Mountains", S)
	for k = 0, 15 do mountain(M, -260 + k * 34 + hash(k) * 14, -230 - hash(k + 20) * 60, 52 + hash(k + 40) * 48, 70 + hash(k + 60) * 30, "#7d8db3") end
	for k = 0, 12 do mountain(M, -200 + k * 33 + hash(k + 5) * 12, -165 - hash(k + 25) * 25, 32 + hash(k + 45) * 28, 52 + hash(k + 65) * 18, "#5d6d93") end
	for k = 0, 9 do mountain(M, -150 + k * 33 + hash(k + 9) * 10, -125 - hash(k + 29) * 12, 16 + hash(k + 49) * 14, 40 + hash(k + 69) * 12, "#46557a") end
	for s = -1, 1, 2 do for k = 0, 8 do mountain(M, s * (150 + hash(k + 90) * 50), 80 - k * 30, 45 + hash(k + 91) * 45, 55 + hash(k + 92) * 18, "#6d7da3") end end
	-- chimney smoke
	for _, h in ipairs(d.houses) do
		local e = part(S, Vector3.new(0.6, 0.2, 0.6), at(h:GetAttribute("chimX"), 10.6, h:GetAttribute("chimZ")), "#ffffff", { transparency = 1, shadow = false })
		local pe = Instance.new("ParticleEmitter") pe.Texture = "rbxasset://textures/particles/smoke_main.dds" pe.Color = ColorSequence.new(C3("#e8e8f0"))
		pe.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.8), NumberSequenceKeypoint.new(1, 4) }) pe.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.5), NumberSequenceKeypoint.new(1, 1) })
		pe.Lifetime = NumberRange.new(4, 6) pe.Rate = 3 pe.Speed = NumberRange.new(1.5, 2.2) pe.Acceleration = Vector3.new(0.6, 0, 0) pe.Parent = e
	end
	-- fire truck (shots 10-11)
	local T = group("FireTruck", S) d.truck = T
	part(T, Vector3.new(4.2, 3.4, 11), at(-1.8, 2.6, -6), "#d62828", { mat = Enum.Material.SmoothPlastic, reflect = 0.05 })
	part(T, Vector3.new(4.25, 0.5, 11.05), at(-1.8, 1.6, -6), "#f1f1f1")
	part(T, Vector3.new(3.6, 1.6, 0.1), at(-1.8, 3.4, -0.48), "#9bd1ff", { mat = Enum.Material.Glass, transparency = 0.2 })
	for _, z in ipairs({ -9.5, -2.5 }) do for s = -1, 1, 2 do cyl(T, 1, 0.7, at(-1.8 + s * 2.1, 1, z) * CFrame.Angles(0, 0, math.pi / 2), "#222222") end end
	for s = -1, 1, 2 do part(T, Vector3.new(0.2, 0.2, 9), at(-1.8 + s * 0.8, 4.5, -7), "#c9c9c9", { mat = Enum.Material.Metal }) end
	for z = -11, -3 do part(T, Vector3.new(1.6, 0.12, 0.12), at(-1.8, 4.5, z), "#c9c9c9", { mat = Enum.Material.Metal }) end
	d.siren = part(T, Vector3.new(1.4, 0.4, 0.6), at(-1.8, 4.5, -1.6), "#ff2d2d", { mat = Enum.Material.Neon })
	-- burning shed + campfire (shot 11)
	part(S, Vector3.new(5, 3.6, 4), at(-22, 1.8, -4), "#7a4b2a", { mat = Enum.Material.WoodPlanks })
	part(S, Vector3.new(5.6, 0.4, 4.6), at(-22, 3.8, -4), "#3d2b1f")
	local fz = part(S, Vector3.new(3, 1, 3), at(-22, 4.2, -4), "#ff7b00", { transparency = 1 })
	local f = Instance.new("Fire") f.Size = 14 f.Heat = 18 f.Parent = fz
	light(fz, "PointLight", { Color = C3("#ff8a2b"), Range = 30, Brightness = 3, Shadows = true })
	d.campfire = group("Campfire", S)
	for k = 0, 3 do cyl(d.campfire, 0.18, 1.8, at(-18.9, 0.2, 0.3) * CFrame.Angles(0, k * math.pi / 4, 0) * CFrame.Angles(math.pi / 2, 0, 0), "#5a3418", { mat = Enum.Material.Wood }) end
	local cfz = part(d.campfire, Vector3.new(1, 1, 1), at(-18.9, 0.6, 0.3), "#ff7b00", { transparency = 1 })
	local cf2 = Instance.new("Fire") cf2.Size = 4 cf2.Heat = 8 cf2.Parent = cfz
	light(cfz, "PointLight", { Color = C3("#ff9a3c"), Range = 16, Brightness = 2.5 })
	-- storm drain, snow mound, sunscreen trail
	part(S, Vector3.new(1.6, 0.06, 2.6), at(4.3, 0.04, 14), "#2b2d42", { mat = Enum.Material.DiamondPlate })
	d.mound = ball(S, 3.4, at(2.5, -0.6, 20), "#f7fbff", { mat = Enum.Material.Snow }) d.mound.Size = Vector3.new(8.2, 4.2, 7.5)
	d.trail = group("SunscreenTrail", S)
	for k = 0, 13 do
		cyl(d.trail, 0.22, 0.75, at(math.sin(k * 1.3) * 1.2, 0.22, -16 - k * 2.4) * CFrame.Angles(math.pi / 2, hash(k) * 6, 0), (k % 2 == 1) and "#ff9f1c" or "#ffd23f")
	end
	-- snowfall emitter (moved over the camera area each shot)
	d.snow = part(S, Vector3.new(80, 1, 80), at(0, 40, 0), "#ffffff", { transparency = 1, shadow = false })
	local sp = Instance.new("ParticleEmitter") sp.Texture = "rbxasset://textures/particles/sparkles_main.dds" sp.Color = ColorSequence.new(Color3.new(1, 1, 1))
	sp.Size = NumberSequence.new(0.25) sp.Lifetime = NumberRange.new(12, 16) sp.Rate = 220 sp.Speed = NumberRange.new(3, 4) sp.EmissionDirection = Enum.NormalId.Bottom
	sp.SpreadAngle = Vector2.new(10, 10) sp.LightEmission = 0.6 sp.Parent = d.snow d.snowFx = sp
	SET.town = { model = S, d = d }
end

local function room(parent, ox, w, dpt, h, floorC, wallC, floorMat, wallMat)
	part(parent, Vector3.new(w, 0.4, dpt), at(ox, -0.2, 0), floorC, { mat = floorMat or Enum.Material.WoodPlanks })
	local back = part(parent, Vector3.new(w, h, 0.4), at(ox, h / 2, -dpt / 2), wallC, { mat = wallMat or Enum.Material.SmoothPlastic })
	part(parent, Vector3.new(0.4, h, dpt), at(ox - w / 2, h / 2, 0), wallC, { mat = wallMat or Enum.Material.SmoothPlastic })
	part(parent, Vector3.new(0.4, h, dpt), at(ox + w / 2, h / 2, 0), wallC, { mat = wallMat or Enum.Material.SmoothPlastic })
	return back
end

local function buildInteriors()
	-- OPERATING ROOM
	do local S = group("OR") local ox = OX.OR local d = {}
		room(S, ox, 26, 22, 14, "#e8edf0", "#bfe3dc", Enum.Material.Marble, Enum.Material.Tile)
		part(S, Vector3.new(3.2, 0.5, 8), at(ox, 3.2, 0), "#dfe6ee", { mat = Enum.Material.Metal })
		cyl(S, 0.5, 3, at(ox, 1.5, 0), "#9aa5b1", { mat = Enum.Material.Metal })
		part(S, Vector3.new(3.0, 0.3, 7.6), at(ox, 3.55, 0), "#7fc8b9")
		cyl(S, 2.2, 0.8, at(ox, 9.6, 1.5), "#dfe6ee", { mat = Enum.Material.Metal })
		local lampPart = part(S, Vector3.new(3.6, 0.05, 3.6), at(ox, 9.18, 1.5), "#ffffff", { mat = Enum.Material.Neon, shadow = false })
		light(lampPart, "SpotLight", { Face = Enum.NormalId.Bottom, Range = 20, Angle = 70, Brightness = 4, Shadows = true })
		sign(S, 6, 1.4, Vector3.new(ox, 11, -10.75), Vector3.new(0, 0, 1), "SURGERY", "#e63946", "#ffffff")
		sign(S, 3, 4, Vector3.new(ox + 8, 6, -10.75), Vector3.new(0, 0, 1), "HEART\n❤\n(LEFT?)\n(RIGHT?)", "#fffaf0", "#2b2d42")
		part(S, Vector3.new(3.2, 2.2, 0.4), at(ox - 7, 6, -6), "#2b2d42")
		sign(S, 2.9, 1.9, Vector3.new(ox - 7, 6, -5.75), Vector3.new(0, 0, 1), "♥ 72", "#0b1d17", "#3ddc97", { glow = true })
		d.stool = part(S, Vector3.new(2.4, 2.2, 2.4), at(ox + 2.9, 1.1, -0.6), "#9aa5b1", { mat = Enum.Material.Metal })
		SET.OR = { model = S, d = d } end
	-- MAYOR'S OFFICE
	do local S = group("Office") local ox = OX.office local d = {}
		room(S, ox, 28, 20, 15, "#9b6a3e", "#2d6a4f")
		part(S, Vector3.new(14, 0.06, 9), at(ox, 0.03, 1), "#d00000", { mat = Enum.Material.Fabric, shadow = false })
		sign(S, 7, 6, Vector3.new(ox - 6, 8, -9.75), Vector3.new(0, 0, 1), "", "#8ecae6", "#ffffff")
		sign(S, 4, 5, Vector3.new(ox + 6.5, 8.5, -9.75), Vector3.new(0, 0, 1), "🙂\nMAYOR\n(AGE 11)", "#fdf0d5", "#333333")
		part(S, Vector3.new(12, 0.5, 4.5), at(ox, 4.25, 0), "#6b3f1d", { mat = Enum.Material.Wood })
		part(S, Vector3.new(3.2, 4, 4), at(ox - 4.1, 2, 0), "#5a3418", { mat = Enum.Material.Wood })
		part(S, Vector3.new(3.2, 4, 4), at(ox + 4.1, 2, 0), "#5a3418", { mat = Enum.Material.Wood })
		part(S, Vector3.new(3.6, 0.6, 0.6), at(ox + 3.4, 4.65, 1.75), "#2b2d42")
		sign(S, 3.4, 0.9, Vector3.new(ox + 3.4, 4.95, 2.08), Vector3.new(0, 0.25, 1).Unit, "MAYOR", "#2b2d42", "#ffd23f")
		d.gummies = {}
		local gcols = { "#ff4d6d", "#ffd23f", "#3ddc97", "#4cc9f0", "#ff8c42", "#b5179e" }
		for k = 0, 39 do
			local r, a = hash(k) * 1.2, hash(k + 1) * 6.28
			local base = CFrame.new(ox - 3 + math.cos(a) * r, 4.7 + (1.2 - r) * 0.5 * hash(k + 2), 0.3 + math.sin(a) * r * 0.6) * CFrame.Angles(hash(k + 3) * 3, hash(k + 4) * 3, 0)
			local g = part(S, Vector3.new(0.32, 0.42, 0.24), base, gcols[k % 6 + 1], { mat = Enum.Material.Glass, transparency = 0.12 })
			table.insert(d.gummies, { part = g, base = base, k = k })
		end
		part(S, Vector3.new(5, 0.8, 4), at(ox, 2.6, -4.5), "#7b2cbf", { mat = Enum.Material.Fabric })
		part(S, Vector3.new(5, 9, 1), at(ox, 6.5, -6.4), "#7b2cbf", { mat = Enum.Material.Fabric })
		cyl(S, 0.3, 2.2, at(ox, 1.1, -4.5), "#333333")
		local bc = { "#e63946", "#2a9d8f", "#ffbe0b", "#3a86ff" }
		for k = 0, 3 do part(S, Vector3.new(3.6 - k * 0.2, 0.36, 2.6), at(ox + (hash(k) - 0.5) * 0.3, 3.18 + k * 0.36, -3.6) * CFrame.Angles(0, (hash(k + 4) - 0.5) * 0.3, 0), bc[k + 1]) end
		for s = -1, 1, 2 do cyl(S, 0.1, 9, at(ox + s * 12, 4.5, -8), "#c9a227", { mat = Enum.Material.Metal }) sign(S, 3, 2, Vector3.new(ox + s * 12 + 1.5, 7.8, -8), Vector3.new(0, 0, 1), "❄", "#219ebc", "#ffffff") end
		light(part(S, Vector3.new(1, 1, 1), at(ox, 13, 2), "#ffffff", { transparency = 1 }), "PointLight", { Range = 30, Brightness = 1.2, Color = C3("#fff1d6") })
		SET.office = { model = S, d = d } end
	-- CANDY SHOP / CANDY BANK
	do local S = group("Shop") local ox = OX.shop local d = {}
		room(S, ox, 30, 22, 26, "#ffffff", "#ffc8dd", Enum.Material.Marble)
		part(S, Vector3.new(14, 4, 3), at(ox, 2, 2), "#8338ec") part(S, Vector3.new(14.6, 0.4, 3.4), at(ox, 4.2, 2), "#ffbe0b")
		local jc = { "#ff4d6d", "#ffd23f", "#3ddc97", "#4cc9f0", "#ff8c42", "#b5179e", "#90be6d" }
		for row = 0, 2 do
			part(S, Vector3.new(26, 0.3, 2), at(ox, 3 + row * 3, -9.5), "#bc6c25", { mat = Enum.Material.Wood })
			for k = 0, 10 do local x = ox - 12 + k * 2.4
				cyl(S, 0.7, 1.8, at(x, 4.1 + row * 3, -9.5), "#ffffff", { mat = Enum.Material.Glass, transparency = 0.6 })
				cyl(S, 0.6, 1.2, at(x, 3.85 + row * 3, -9.5), jc[(k + row) % 7 + 1])
				cyl(S, 0.72, 0.25, at(x, 5.1 + row * 3, -9.5), "#e63946")
			end
		end
		d.price = group("PriceSign", S)
		sign(d.price, 11, 3.4, Vector3.new(ox, 12.4, -10.75), Vector3.new(0, 0, 1), '1 GUMMY WORM\n<font color="#e63946">= $40</font>', "#fffbe6", "#2b2d42")
		d.worm = group("Worm", d.price)
		for k = 0, 5 do ball(d.worm, 0.22, at(ox + math.sin(k * 0.9) * 0.2 + k * 0.3 - 0.75, 4.75, 2), ({ "#ff4d6d", "#ffd23f", "#3ddc97" })[k % 3 + 1], { mat = Enum.Material.Glass }) end
		d.bank = group("BankSign", S)
		sign(d.bank, 11, 2.4, Vector3.new(ox, 12.6, -10.75), Vector3.new(0, 0, 1), "CANDY BANK", "#2a9d8f", "#ffffff")
		sign(d.bank, 6, 3.2, Vector3.new(ox + 8.5, 7.2, -10.75), Vector3.new(0, 0, 1), 'TODAY\'S RATES\n<font color="#e63946">1 WORM = $55</font>\n1 BEAR = $12', "#fffbe6", "#2b2d42")
		d.box = part(S, Vector3.new(3, 1.3, 2), at(ox + 2.4, 0.65, -0.8), "#bc6c25", { mat = Enum.Material.Wood })
		light(part(S, Vector3.new(1, 1, 1), at(ox, 14, 2), "#ffffff", { transparency = 1 }), "PointLight", { Range = 34, Brightness = 1.4 })
		SET.shop = { model = S, d = d } end
	-- BEDROOM
	do local S = group("Bedroom") local ox = OX.bed local d = {}
		d.wall = room(S, ox, 28, 22, 14, "#c9a88a", "#8e7dbe", Enum.Material.Carpet)
		d.window = sign(S, 6, 5, Vector3.new(ox - 5, 8, -10.75), Vector3.new(0, 0, 1), "🌙", "#1c2541", "#f8f9fa", { glow = true })
		part(S, Vector3.new(9, 6, 0.8), at(ox + 3, 3, -9.2), "#6b3f1d", { mat = Enum.Material.Wood })
		part(S, Vector3.new(9, 1.6, 10), at(ox + 3, 0.8, -4), "#7f4f24", { mat = Enum.Material.Wood })
		part(S, Vector3.new(8.6, 1.2, 9.6), at(ox + 3, 2.2, -4), "#f8f9fa", { mat = Enum.Material.Fabric })
		for s = -1, 1, 2 do part(S, Vector3.new(3.4, 0.9, 1.8), at(ox + 3 + s * 2.1, 3.1, -7.8), "#ffffff", { mat = Enum.Material.Fabric }) end
		d.blanket = part(S, Vector3.new(9, 0.6, 7.6), at(ox + 3, 3.62, -2.7), "#e76f51", { mat = Enum.Material.Fabric })
		d.dummies = group("PillowPeople", S)
		for s = -1, 1, 2 do
			part(d.dummies, Vector3.new(1.6, 1.4, 1.2), at(ox + 3 + s * 2.1, 3.7, -6.5), "#ffffff", { mat = Enum.Material.Fabric })
			sign(d.dummies, 1.2, 1.0, Vector3.new(ox + 3 + s * 2.1, 3.75, -5.85), Vector3.new(0, 0.3, 1).Unit, "◉ ◉\n‿", nil, "#1d1a22")
			part(d.dummies, Vector3.new(1.7, 0.35, 1.3), at(ox + 3 + s * 2.1, 4.45, -6.55), s < 0 and "#7a2e2e" or "#222222")
			part(d.dummies, Vector3.new(2.6, 1.0, 4), at(ox + 3 + s * 2.1, 3.1, -3.9), "#ffffff", { mat = Enum.Material.Fabric })
		end
		for _, x in ipairs({ -3.2, 9.2 }) do part(S, Vector3.new(2.4, 2.8, 2.2), at(ox + x, 1.4, -8.4), "#bc6c25", { mat = Enum.Material.Wood }) end
		local lamp = part(S, Vector3.new(1.4, 1.0, 1.4), at(ox + 9.2, 4.9, -8.4), "#fff1b8", { mat = Enum.Material.Neon })
		d.lamp = light(lamp, "PointLight", { Color = C3("#ffc46b"), Range = 16, Brightness = 1.5, Shadows = true })
		d.clock = group("Alarm", S)
		cyl(d.clock, 0.75, 0.5, at(ox - 3.2, 3.65, -8.2) * CFrame.Angles(math.pi / 2, 0, 0), "#e63946")
		sign(d.clock, 1.25, 1.25, Vector3.new(ox - 3.2, 3.65, -7.9), Vector3.new(0, 0, 1), "🕖", nil, "#222222")
		for s = -1, 1, 2 do ball(d.clock, 0.32, at(ox - 3.2 + s * 0.45, 4.45, -8.2), "#c9a227", { mat = Enum.Material.Metal }) end
		part(S, Vector3.new(0.4, 9, 5.6), at(ox + 13.8, 4.5, 5), "#f6f1e9")
		SET.bed = { model = S, d = d } end
	-- BASEMENT + ELEVATOR
	do local S = group("Basement") local ox = OX.base local d = {}
		part(S, Vector3.new(32, 0.4, 24), at(ox, -0.2, 0), "#6c6f75", { mat = Enum.Material.Concrete })
		part(S, Vector3.new(21, 15, 0.4), at(ox - 5.5, 7.5, -12), "#5c3a32", { mat = Enum.Material.Brick })
		part(S, Vector3.new(5, 15, 0.4), at(ox + 13.5, 7.5, -12), "#5c3a32", { mat = Enum.Material.Brick })
		part(S, Vector3.new(6, 6, 0.4), at(ox + 8, 12, -12), "#5c3a32", { mat = Enum.Material.Brick })
		for s = -1, 1, 2 do part(S, Vector3.new(0.4, 15, 24), at(ox + s * 16, 7.5, 0), "#5c3a32", { mat = Enum.Material.Brick }) end
		cyl(S, 3.2, 9, at(ox - 6, 4.5, -6), "#7d5a3c", { mat = Enum.Material.CorrodedMetal })
		for _, y in ipairs({ 1.5, 4.5, 7.5 }) do cyl(S, 3.3, 0.3, at(ox - 6, y, -6), "#5a3e2b", { mat = Enum.Material.Metal }) end
		local glow = part(S, Vector3.new(1.6, 0.8, 0.1), at(ox - 6, 2.6, -2.8), "#ff7b00", { mat = Enum.Material.Neon })
		light(glow, "PointLight", { Color = C3("#ff7a2a"), Range = 12, Brightness = 2 })
		part(S, Vector3.new(2.4, 3.2, 0.3), at(ox - 0.5, 6, -11.7), "#ced4da", { mat = Enum.Material.Metal })
		d.button = cyl(S, 0.7, 0.4, at(ox - 0.5, 6, -11.4) * CFrame.Angles(math.pi / 2, 0, 0), "#e63946", { mat = Enum.Material.Neon })
		d.buttonBase = d.button.CFrame
		sign(S, 3.4, 1.2, Vector3.new(ox - 0.5, 8.4, -11.6), Vector3.new(0, 0, 1), "STAFF ONLY", "#d62828", "#ffffff")
		local ex = ox + 8
		for s = -1, 1, 2 do part(S, Vector3.new(0.7, 10.4, 0.6), at(ex + s * 3.35, 5.2, -11.8), "#adb5bd", { mat = Enum.Material.Metal }) end
		part(S, Vector3.new(7.4, 1.4, 0.6), at(ex, 9.7, -11.8), "#adb5bd", { mat = Enum.Material.Metal })
		sign(S, 2, 0.8, Vector3.new(ex, 10, -11.45), Vector3.new(0, 0, 1), "▼ B∞", "#111111", "#ff4d4d", { glow = true })
		-- elevator car behind the doors
		part(S, Vector3.new(6, 0.2, 6), at(ex, 0.1, -15), "#c9a227", { mat = Enum.Material.Metal })
		part(S, Vector3.new(6, 9, 0.2), at(ex, 4.5, -18), "#e9d8a6") part(S, Vector3.new(0.2, 9, 6), at(ex - 3, 4.5, -15), "#e9d8a6") part(S, Vector3.new(0.2, 9, 6), at(ex + 3, 4.5, -15), "#e9d8a6")
		part(S, Vector3.new(6, 0.2, 6), at(ex, 9, -15), "#e9d8a6")
		light(part(S, Vector3.new(4, 0.15, 0.1), at(ex, 8.85, -15), "#fff3c4", { mat = Enum.Material.Neon }), "PointLight", { Range = 10, Brightness = 2, Color = C3("#fff0c8") })
		d.doorL = part(S, Vector3.new(3, 9, 0.25), at(ex - 1.5, 4.5, -11.35), "#ced4da", { mat = Enum.Material.Metal })
		d.doorR = part(S, Vector3.new(3, 9, 0.25), at(ex + 1.5, 4.5, -11.35), "#ced4da", { mat = Enum.Material.Metal })
		d.doorX = ex
		d.keypad = part(S, Vector3.new(1.6, 2.4, 0.3), at(ex + 4.6, 5.2, -11.45), "#495057", { mat = Enum.Material.Metal })
		d.kpScreen = part(S, Vector3.new(1.3, 0.5, 0.05), at(ex + 4.6, 6.0, -11.28), "#ff3b3b", { mat = Enum.Material.Neon, shadow = false })
		d.kpCover = part(S, Vector3.new(1.7, 2.5, 0.12), at(ex + 4.6, 5.2, -11.2), "#6c757d", { mat = Enum.Material.Metal })
		d.kpCoverBase = d.kpCover.CFrame
		d.sparks = part(S, Vector3.new(0.5, 0.5, 0.5), at(ex + 4.6, 5.2, -11.0), "#ffffff", { transparency = 1 })
		local sk = Instance.new("ParticleEmitter") sk.Texture = "rbxasset://textures/particles/sparkles_main.dds" sk.Color = ColorSequence.new(C3("#ffd60a")) sk.LightEmission = 1
		sk.Size = NumberSequence.new(0.25) sk.Lifetime = NumberRange.new(0.3, 0.6) sk.Rate = 0 sk.Speed = NumberRange.new(6, 10) sk.SpreadAngle = Vector2.new(60, 60) sk.Acceleration = Vector3.new(0, -20, 0) sk.Parent = d.sparks d.sparkFx = sk
		local bulb = ball(S, 0.4, at(ox + 2, 11, 2), "#fff2c4", { mat = Enum.Material.Neon })
		d.bulb = light(bulb, "PointLight", { Color = C3("#ffd98a"), Range = 24, Brightness = 1.6, Shadows = true })
		for k = 0, 5 do part(S, Vector3.new(2 + hash(k) * 1.5, 1.6 + hash(k + 1), 2), at(ox + 12 + hash(k + 3) * 2, 0.9 + (k > 2 and 1.8 or 0), 4 - (k % 3) * 2.4), "#a98467", { mat = Enum.Material.Cardboard }) end
		SET.base = { model = S, d = d } end
	-- GRANDMA'S LIVING ROOM
	do local S = group("Living") local ox = OX.living local d = {}
		room(S, ox, 28, 22, 14, "#7f4f24", "#e9c46a")
		cyl(S, 6, 0.08, at(ox, 0.05, 1), "#9d4edd", { mat = Enum.Material.Fabric, shadow = false })
		part(S, Vector3.new(8, 7, 1.6), at(ox - 6, 3.5, -10.6), "#9c6644", { mat = Enum.Material.Brick })
		part(S, Vector3.new(4.4, 3.8, 0.5), at(ox - 6, 2.1, -10), "#1a1110")
		local fp = part(S, Vector3.new(2, 0.5, 1), at(ox - 6, 0.6, -9.6), "#ff7b00", { transparency = 1 })
		local fire = Instance.new("Fire") fire.Size = 5 fire.Heat = 7 fire.Parent = fp
		light(fp, "PointLight", { Color = C3("#ff8a2b"), Range = 20, Brightness = 2.2, Shadows = true })
		d.rocker = group("RockingChair", S)
		part(d.rocker, Vector3.new(3.6, 0.4, 3.2), at(ox + 2, 2.4, -1.8), "#8d5a3b", { mat = Enum.Material.Wood })
		part(d.rocker, Vector3.new(3.6, 6, 0.4), at(ox + 2, 5.2, -3.4), "#8d5a3b", { mat = Enum.Material.Wood })
		part(d.rocker, Vector3.new(3.4, 0.6, 3), at(ox + 2, 2.8, -1.7), "#e5383b", { mat = Enum.Material.Fabric })
		for s = -1, 1, 2 do part(d.rocker, Vector3.new(0.3, 0.4, 4.6), at(ox + 2 + s * 1.6, 0.3, -1.8), "#6f4518", { mat = Enum.Material.Wood }) end
		d.rockerBase = d.rocker:GetPivot()
		light(part(S, Vector3.new(1.6, 1.6, 1.6), at(ox + 9, 7.6, -6), "#fff1b8", { mat = Enum.Material.Neon }), "PointLight", { Color = C3("#ffc46b"), Range = 20, Brightness = 1.4 })
		SET.living = { model = S, d = d } end
end

local function buildResort()
	local S = group("Resort") local ox = OX.resort local d = {}
	part(S, Vector3.new(260, 1, 260), at(ox, -0.5, 0), "#f2d49b", { mat = Enum.Material.Sand, shadow = false })
	workspace.Terrain:FillBlock(CFrame.new(ox, -1, -10), Vector3.new(60, 3.2, 44), Enum.Material.Water)
	workspace.Terrain.WaterColor = C3("#1fb5d6") workspace.Terrain.WaterTransparency = 0.6 workspace.Terrain.WaterWaveSize = 0.15 workspace.Terrain.WaterWaveSpeed = 12
	part(S, Vector3.new(62, 0.5, 1.2), at(ox, 0.35, 12.6), "#ffffff") part(S, Vector3.new(62, 0.5, 1.2), at(ox, 0.35, -32.6), "#ffffff")
	part(S, Vector3.new(1.2, 0.5, 46), at(ox - 30.6, 0.35, -10), "#ffffff") part(S, Vector3.new(1.2, 0.5, 46), at(ox + 30.6, 0.35, -10), "#ffffff")
	sign(S, 10, 2.2, Vector3.new(ox, 9, -36), Vector3.new(0, 0, 1), "WAVE POOL", "#ff6fa3", "#ffffff")
	local function palm(x, z, h, lean)
		local m = group("Palm", S)
		local px, py = x, 0
		for i = 0, 7 do
			cyl(m, 0.6 - i * 0.03, h / 8 + 0.15, at(px, py + h / 16, z) * CFrame.Angles(0, 0, -lean * i / 8), (i % 2 == 1) and "#a47148" or "#8d5a3b", { mat = Enum.Material.Wood })
			py = py + h / 8 px = px + math.sin(lean * i / 8) * h / 8
		end
		for k = 0, 6 do local a = k / 7 * math.pi * 2
			part(m, Vector3.new(0.9, 0.12, 5), CFrame.lookAt(Vector3.new(px + math.cos(a) * 2, py - 0.4, z + math.sin(a) * 2), Vector3.new(px + math.cos(a) * 6, py - 2.2, z + math.sin(a) * 6)), (k % 2 == 1) and "#2b9348" or "#55a630", { mat = Enum.Material.Grass })
		end
	end
	for k, p in ipairs({ { -36, 6 }, { -38, -14 }, { -35, -30 }, { 36, 6 }, { 37, -16 }, { 34, -32 }, { -20, 22 }, { 22, 22 }, { -46, 18 }, { 46, 20 }, { 0, -46 }, { -18, -44 }, { 18, -44 } }) do palm(ox + p[1], p[2], 9 + hash(k) * 5, 0.25 + hash(k + 1) * 0.3) end
	-- tiki bar + chef station
	part(S, Vector3.new(10, 3.6, 3), at(ox + 24, 1.8, 18), "#8d5a3b", { mat = Enum.Material.Wood })
	part(S, Vector3.new(10.6, 0.4, 3.6), at(ox + 24, 3.8, 18), "#bc6c25", { mat = Enum.Material.Wood })
	part(S, Vector3.new(12, 1.2, 7), at(ox + 24, 9.4, 17) * CFrame.Angles(0, 0, 0), "#d4a373", { mat = Enum.Material.Grass })
	sign(S, 6, 1.4, Vector3.new(ox + 24, 7.2, 18.3), Vector3.new(0, 0, 1), "TIKI BAR", "#e76f51", "#ffffff")
	part(S, Vector3.new(7, 3.6, 3.4), at(ox - 24, 1.8, 18), "#ffffff")
	part(S, Vector3.new(7.4, 0.3, 3.8), at(ox - 24, 3.75, 18), "#adb5bd", { mat = Enum.Material.Metal })
	d.ham = ball(S, 0.9, at(ox - 24, 4.6, 18.2), "#d9776b") d.ham.Size = Vector3.new(2.6, 1.6, 1.7)
	light(part(S, Vector3.new(0.4, 0.4, 0.4), at(ox - 24, 6, 18.5), "#ffffff", { transparency = 1 }), "PointLight", { Color = C3("#ffa64d"), Range = 9, Brightness = 2 })
	sign(S, 5, 1.2, Vector3.new(ox - 24, 2.2, 19.75), Vector3.new(0, 0, 1), "HAM ⭑ ALL DAY", "#fffbe6", "#d62828")
	-- umbrellas
	local uc = { "#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93", "#ff6fa3" }
	for k = 0, 9 do local x, z = -40 + k * 9, 20 + (k % 2) * 6
		if math.abs(x - 24) >= 7 and math.abs(x + 24) >= 6 then
			cyl(S, 0.12, 6, at(ox + x, 3, z), "#ffffff")
			cyl(S, 3.4, 0.4, at(ox + x, 6.2, z), uc[k % 6 + 1], { mat = Enum.Material.Fabric })
		end
	end
	-- the underground "sky": a painted cave wall ring
	for k = 0, 23 do local a = k / 24 * math.pi * 2
		part(S, Vector3.new(30, 60, 2), CFrame.lookAt(Vector3.new(ox + math.cos(a) * 110, 28, math.sin(a) * 110), Vector3.new(ox, 28, 0)), "#7cc8ff", { shadow = false })
	end
	-- karaoke stage
	part(S, Vector3.new(12, 1, 6), at(ox - 20, 0.5, -40), "#6a4c93")
	sign(S, 7, 1.5, Vector3.new(ox - 20, 7, -42.8), Vector3.new(0, 0, 1), "KARAOKE", "#240046", "#ffd23f", { glow = true })
	-- elevator facade at the near edge, opening toward -z
	local ez = 40
	part(S, Vector3.new(6, 0.3, 6), at(ox, 0.15, ez), "#c9a227", { mat = Enum.Material.Metal })
	part(S, Vector3.new(6, 9, 0.3), at(ox, 4.5, ez + 3), "#e9d8a6") part(S, Vector3.new(0.3, 9, 6), at(ox - 3, 4.5, ez), "#e9d8a6") part(S, Vector3.new(0.3, 9, 6), at(ox + 3, 4.5, ez), "#e9d8a6")
	part(S, Vector3.new(6.4, 0.3, 6.4), at(ox, 9, ez), "#e9d8a6")
	part(S, Vector3.new(16, 12, 1), at(ox - 11, 6, ez - 3.3), "#adb5bd", { mat = Enum.Material.Metal }) part(S, Vector3.new(16, 12, 1), at(ox + 11, 6, ez - 3.3), "#adb5bd", { mat = Enum.Material.Metal })
	part(S, Vector3.new(6, 3, 1), at(ox, 10.5, ez - 3.3), "#adb5bd", { mat = Enum.Material.Metal })
	d.edl = part(S, Vector3.new(3, 9, 0.25), at(ox - 1.5, 4.5, ez - 2.9), "#ced4da", { mat = Enum.Material.Metal })
	d.edr = part(S, Vector3.new(3, 9, 0.25), at(ox + 1.5, 4.5, ez - 2.9), "#ced4da", { mat = Enum.Material.Metal })
	light(part(S, Vector3.new(0.4, 0.4, 0.4), at(ox, 7.5, ez + 1), "#ffffff", { transparency = 1 }), "PointLight", { Color = C3("#fff0c8"), Range = 9, Brightness = 1.5 })
	-- floats
	d.floats = {}
	local fc = { "#ffd23f", "#3ddc97", "#4cc9f0", "#ff8c42", "#b5179e", "#ff4d6d" }
	local function float(col, flamingo)
		local m = group("Float", S)
		local ring = part(m, Vector3.new(1.5, 4.4, 4.4), CFrame.new(0, 0, 0) * CFrame.Angles(0, 0, math.pi / 2), col, { shape = Enum.PartType.Cylinder, mat = Enum.Material.SmoothPlastic, reflect = 0.08 })
		ring.Name = "Ring"
		if flamingo then
			cyl(m, 0.32, 2.6, CFrame.new(0, 1.3, 2.1), "#ff6fa3")
			ball(m, 0.55, CFrame.new(0, 2.85, 2.4), "#ff6fa3") part(m, Vector3.new(0.3, 0.3, 0.8), CFrame.new(0, 2.75, 3.05), "#222222")
		end
		m.WorldPivot = CFrame.new()
		return m
	end
	for i = 1, 20 do local f = float(fc[i % 6 + 1], i % 6 == 0) table.insert(d.floats, f) end
	d.momFloat = float("#ff6fa3", true) d.dadFloat = float("#4cc9f0", false) d.granFloat = float("#ff6fa3", true)
	d.kidFloats = { float("#ffd23f", false), float("#3ddc97", false) }
	d.flyHam = ball(S, 0.6, CFrame.new(ox, -50, 0), "#d9776b") d.flyHam.Size = Vector3.new(1.8, 1.1, 1.2)
	SET.resort = { model = S, d = d }
end

buildTown() buildInteriors() buildResort()

-------------------------------------------------------------------------------- faces (GUI, 14 expressions)
local INK = C3("#1d1a22")
local function frame(parent, x, y, w, h, color, opts)
	opts = opts or {}
	local f = Instance.new("Frame") f.AnchorPoint = Vector2.new(0.5, 0.5) f.Position = UDim2.fromScale(x, y) f.Size = UDim2.fromScale(w, h)
	f.BackgroundColor3 = color or INK f.BorderSizePixel = 0 f.Rotation = opts.rot or 0 f.ZIndex = opts.z or 2
	if opts.round then local c = Instance.new("UICorner") c.CornerRadius = UDim.new(opts.round, 0) c.Parent = f end
	if opts.stroke then local s = Instance.new("UIStroke") s.Thickness = opts.stroke s.Color = INK s.Parent = f end
	if opts.clip then f.ClipsDescendants = true end
	if opts.alpha then f.BackgroundTransparency = opts.alpha end
	f.Parent = parent
	return f
end
local EXPR = {
	neutral    = { eye = "n", brow = 0, mouth = "flat" },
	happy      = { eye = "n", brow = 0, mouth = "smile" },
	grin       = { eye = "n", brow = 0, lift = 0.02, mouth = "grin" },
	shocked    = { eye = "tiny", brow = 0, lift = 0.06, mouth = "O" },
	smug       = { eye = "n", lid = 0.45, brow = 0.05, browR = -0.3, mouth = "smirk" },
	angry      = { eye = "n", lid = 0.18, brow = 0.45, mouth = "frown" },
	sad        = { eye = "n", brow = -0.35, lift = 0.03, mouth = "frown" },
	sleep      = { eye = "closed", noBrow = true, mouth = "o" },
	determined = { eye = "n", lid = 0.22, brow = 0.3, mouth = "flat" },
	squint     = { eye = "n", lid = 0.5, brow = 0.2, browR = -0.2, mouth = "wavy" },
	worried    = { eye = "n", brow = -0.3, lift = 0.04, mouth = "wavy" },
	joy        = { eye = "happy", brow = 0, mouth = "grin" },
	deadpan    = { eye = "n", lid = 0.42, brow = 0, mouth = "flat" },
	fierce     = { eye = "n", lid = 0.3, brow = 0.55, mouth = "gritted" },
}
local function buildExpr(gui, name, e, skin)
	local root = frame(gui, 0.5, 0.5, 1, 1, skin, { z = 1, alpha = 1 }) root.Name = name root.Visible = false
	for _, side in ipairs({ { 0.31, 1 }, { 0.69, -1 } }) do
		local x = side[1]
		if e.eye == "closed" or e.eye == "happy" then
			local dir = (e.eye == "closed") and 1 or -1
			frame(root, x - 0.045, 0.43, 0.11, 0.045, INK, { round = 1, rot = 25 * dir * side[2] })
			frame(root, x + 0.045, 0.43, 0.11, 0.045, INK, { round = 1, rot = -25 * dir * side[2] })
		else
			local big = (e.eye == "tiny") and 0.25 or 0.22
			local eye = frame(root, x, 0.42, big * 0.9, big, Color3.new(1, 1, 1), { round = 1, stroke = 3, clip = true })
			local pr = (e.eye == "tiny") and 0.32 or 0.55
			frame(eye, 0.5, 0.55, pr, pr, INK, { round = 1, z = 3 })
			if e.eye ~= "tiny" then frame(eye, 0.62, 0.42, 0.18, 0.18, Color3.new(1, 1, 1), { round = 1, z = 4 }) end
			if e.lid then frame(eye, 0.5, e.lid / 2, 1.2, e.lid, skin, { z = 5 }) frame(eye, 0.5, e.lid, 1.2, 0.08, INK, { z = 6 }) end
		end
		if not e.noBrow then
			local a = (side[2] == 1) and (e.brow or 0) or (e.browR or e.brow or 0)
			frame(root, x, 0.22 - (e.lift or 0), 0.2, 0.05, INK, { round = 1, rot = math.deg(a) * side[2] })
		end
		frame(root, x - 0.14 * side[2] * -1 * 0, 0.62, 0.12, 0.06, C3("#ff7a8a"), { round = 1, alpha = 0.7, z = 1 })
	end
	local m = e.mouth
	if m == "flat" then frame(root, 0.5, 0.75, 0.18, 0.045, INK, { round = 1 })
	elseif m == "smile" then local s = frame(root, 0.5, 0.71, 0.26, 0.2, INK, { round = 1 }) frame(s, 0.5, 0.35, 1.1, 0.75, skin, { z = 3 }) s.ClipsDescendants = true
	elseif m == "grin" then local g = frame(root, 0.5, 0.74, 0.3, 0.18, C3("#5a1f2a"), { round = 0.5, stroke = 3 }) frame(g, 0.5, 0.15, 0.8, 0.25, Color3.new(1, 1, 1), { z = 3 })
	elseif m == "O" then frame(root, 0.5, 0.76, 0.13, 0.17, C3("#5a1f2a"), { round = 1, stroke = 3 })
	elseif m == "o" then frame(root, 0.5, 0.76, 0.08, 0.08, C3("#5a1f2a"), { round = 1, stroke = 2 })
	elseif m == "smirk" then frame(root, 0.52, 0.75, 0.22, 0.045, INK, { round = 1, rot = -14 })
	elseif m == "frown" then local s = frame(root, 0.5, 0.8, 0.24, 0.18, INK, { round = 1 }) frame(s, 0.5, 0.68, 1.1, 0.75, skin, { z = 3 }) s.ClipsDescendants = true
	elseif m == "wavy" then frame(root, 0.44, 0.75, 0.12, 0.04, INK, { round = 1, rot = -18 }) frame(root, 0.56, 0.75, 0.12, 0.04, INK, { round = 1, rot = 18 })
	elseif m == "gritted" then local g = frame(root, 0.5, 0.75, 0.28, 0.12, Color3.new(1, 1, 1), { round = 0.3, stroke = 3 }) frame(g, 0.5, 0.5, 1, 0.08, INK, { z = 3 })
	end
	return root
end
local function buildFace(actor)
	local head = actor.model:FindFirstChild("Head")
	local old = head:FindFirstChildOfClass("Decal") if old then old:Destroy() end
	local s = actor.scale
	local plate = Instance.new("Part") plate.Name = "FacePlate" plate.Size = Vector3.new(1.15 * s, 1.0 * s, 0.05) plate.Transparency = 1 plate.CanCollide = false plate.Massless = true plate.CastShadow = false
	plate.CFrame = head.CFrame * CFrame.new(0, 0, -0.62 * s) plate.Parent = actor.model
	local w = Instance.new("WeldConstraint") w.Part0 = head w.Part1 = plate w.Parent = plate
	local gui = Instance.new("SurfaceGui") gui.Face = Enum.NormalId.Front gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud gui.PixelsPerStud = 140 gui.LightInfluence = 0.55 gui.Parent = plate
	actor.faces = {}
	for name, e in pairs(EXPR) do actor.faces[name] = buildExpr(gui, name, e, actor.skin) end
	-- overlays: talking mouth + blink
	local talk = frame(gui, 0.5, 0.76, 0.42, 0.3, actor.skin, { z = 7 }) talk.Visible = false
	frame(talk, 0.5, 0.5, 0.45, 0.62, C3("#5a1f2a"), { round = 1, z = 8 })
	local blink = frame(gui, 0.5, 0.42, 0.8, 0.3, actor.skin, { z = 7 }) blink.Visible = false
	frame(blink, 0.225, 0.5, 0.22, 0.14, INK, { round = 1, z = 8 }) frame(blink, 0.775, 0.5, 0.22, 0.14, INK, { round = 1, z = 8 })
	actor.talkFx, actor.blinkFx, actor.shownExpr = talk, blink, nil
end

-------------------------------------------------------------------------------- cast
local ACT = {}
local function weldTo(model, limbName, p, offset)
	local limb = model:FindFirstChild(limbName)
	p.Anchored = false p.CanCollide = false p.Massless = true
	p.CFrame = limb.CFrame * offset p.Parent = model
	local w = Instance.new("WeldConstraint") w.Part0 = limb w.Part1 = p w.Parent = p
	return p
end
local function wpart(model, limb, size, offset, color, opts)
	opts = opts or {} opts.anchored = false
	local p = part(model, size, CFrame.new(), color, opts) return weldTo(model, limb, p, offset)
end
-- costume pieces (all welded parts): vests, helmets, hair...
local COSTUME = {}
function COSTUME.vest(m, col, trim) wpart(m, "Torso", Vector3.new(2.12, 2.05, 1.12), CFrame.new(), col) if trim then for _, y in ipairs({ -0.35, 0.35 }) do wpart(m, "Torso", Vector3.new(2.16, 0.18, 1.16), CFrame.new(0, y, 0), trim, { mat = Enum.Material.Neon }) end end end
function COSTUME.sleeves(m, col) for _, a in ipairs({ "Left Arm", "Right Arm" }) do wpart(m, a, Vector3.new(1.08, 1.4, 1.08), CFrame.new(0, 0.3, 0), col) end end
function COSTUME.legs(m, col) for _, a in ipairs({ "Left Leg", "Right Leg" }) do wpart(m, a, Vector3.new(1.06, 2.02, 1.06), CFrame.new(), col) end end
function COSTUME.policeHat(m) wpart(m, "Head", Vector3.new(1.4, 0.5, 1.4), CFrame.new(0, 0.85, 0), "#1b2a55") wpart(m, "Head", Vector3.new(1.0, 0.1, 0.5), CFrame.new(0, 0.62, -0.75), "#111111") wpart(m, "Head", Vector3.new(0.3, 0.3, 0.1), CFrame.new(0, 0.9, -0.71), "#ffd23f", { mat = Enum.Material.Neon }) end
function COSTUME.fireHelmet(m) wpart(m, "Head", Vector3.new(1.5, 0.6, 1.5), CFrame.new(0, 0.85, 0), "#e63946", { reflect = 0.1 }) wpart(m, "Head", Vector3.new(2.0, 0.1, 2.1), CFrame.new(0, 0.58, 0.1), "#e63946") wpart(m, "Head", Vector3.new(0.5, 0.5, 0.1), CFrame.new(0, 1.0, -0.78), "#ffd23f") end
function COSTUME.surgeon(m) wpart(m, "Head", Vector3.new(1.4, 0.45, 1.4), CFrame.new(0, 0.8, 0), "#5bb7a3") wpart(m, "Head", Vector3.new(1.1, 0.45, 0.08), CFrame.new(0, -0.3, -0.66), "#9fd8cb") end
function COSTUME.chefHat(m) wpart(m, "Head", Vector3.new(1.2, 1.0, 1.2), CFrame.new(0, 1.05, 0), "#ffffff") local b = wpart(m, "Head", Vector3.new(1.5, 1.5, 1.5), CFrame.new(0, 1.65, 0), "#ffffff", { shape = Enum.PartType.Ball }) b.Size = Vector3.new(1.5, 1.5, 1.5) end
function COSTUME.hair(m, col, style)
	wpart(m, "Head", Vector3.new(1.42, 0.35, 1.34), CFrame.new(0, 0.68, 0.02), col)
	wpart(m, "Head", Vector3.new(1.4, 0.8, 0.22), CFrame.new(0, 0.3, 0.62), col)
	if style == "long" then wpart(m, "Head", Vector3.new(1.5, 1.8, 0.3), CFrame.new(0, -0.15, 0.62), col) for s = -1, 1, 2 do wpart(m, "Head", Vector3.new(0.25, 1.5, 1.2), CFrame.new(s * 0.72, 0, 0.05), col) end end
	if style == "pigtails" then for s = -1, 1, 2 do wpart(m, "Head", Vector3.new(0.42, 0.9, 0.42), CFrame.new(s * 0.95, -0.05, 0.1) * CFrame.Angles(0, 0, -s * 0.35), col) end end
	if style == "bun" then local b = wpart(m, "Head", Vector3.new(0.8, 0.8, 0.8), CFrame.new(0, 1.05, 0.2), col, { shape = Enum.PartType.Ball }) b.Size = Vector3.new(0.8, 0.8, 0.8) end
	if style == "spiky" then for k = 0, 5 do wpart(m, "Head", Vector3.new(0.42, 0.55, 0.42), CFrame.new(-0.5 + (k % 3) * 0.5, 0.95, (k < 3) and -0.25 or 0.3) * CFrame.Angles((k < 3) and -0.35 or 0.25, 0, (k % 3 - 1) * 0.45), col) end end
end
function COSTUME.glasses(m) for s = -1, 1, 2 do wpart(m, "Head", Vector3.new(0.42, 0.42, 0.06), CFrame.new(s * 0.3, 0.1, -0.66), "#b08d57", { transparency = 0.6, mat = Enum.Material.Glass }) end wpart(m, "Head", Vector3.new(0.2, 0.05, 0.05), CFrame.new(0, 0.1, -0.66), "#b08d57") end
function COSTUME.scarf(m, col) wpart(m, "Torso", Vector3.new(2.15, 0.35, 1.2), CFrame.new(0, 0.92, 0), col) wpart(m, "Torso", Vector3.new(0.45, 0.9, 0.12), CFrame.new(0.5, 0.4, -0.6), col) end
function COSTUME.tie(m) wpart(m, "Torso", Vector3.new(0.3, 1.1, 0.05), CFrame.new(0, 0.3, -0.53), "#d62839") end
function COSTUME.sunhat(m) wpart(m, "Head", Vector3.new(0.1, 2.8, 2.8), CFrame.new(0, 0.62, 0) * CFrame.Angles(0, 0, math.pi / 2), "#f2d49b", { shape = Enum.PartType.Cylinder }) wpart(m, "Head", Vector3.new(0.6, 1.4, 1.4), CFrame.new(0, 0.9, 0) * CFrame.Angles(0, 0, math.pi / 2), "#f2d49b", { shape = Enum.PartType.Cylinder }) end
function COSTUME.beanie(m) wpart(m, "Head", Vector3.new(1.45, 0.55, 1.45), CFrame.new(0, 0.75, 0), "#e63946", { mat = Enum.Material.Fabric }) local p = wpart(m, "Head", Vector3.new(0.4, 0.4, 0.4), CFrame.new(0, 1.15, 0), "#ffffff", { shape = Enum.PartType.Ball }) p.Size = Vector3.new(0.4, 0.4, 0.4) end

local SKIN = { a = "#f1c27d", b = "#e0ac69", c = "#c68642", d = "#8d5524", e = "#a1665e", f = "#ffdbac" }
local function makeActor(name, o)
	local desc = Instance.new("HumanoidDescription")
	local sk = C3(o.skin or SKIN.a)
	desc.HeadColor, desc.TorsoColor, desc.LeftArmColor, desc.RightArmColor, desc.LeftLegColor, desc.RightLegColor = sk, sk, sk, sk, sk, sk
	desc.Shirt = o.shirt or 0 desc.Pants = o.pants or 0
	desc.HatAccessory = o.hat or "" desc.FaceAccessory = o.faceAcc or "" desc.NeckAccessory = o.neck or "" desc.HairAccessory = ""
	local ok, model = pcall(function() return Players:CreateHumanoidModelFromDescription(desc, Enum.HumanoidRigType.R6) end)
	if not ok then warn("WinterSleep: could not build", name, model) return end
	model.Name = name
	local anim = model:FindFirstChild("Animate") if anim then anim:Destroy() end
	local hum = model:FindFirstChildOfClass("Humanoid")
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None hum.PlatformStand = true hum.BreakJointsOnDeath = false hum.RequiresNeck = false
	local animator = hum:FindFirstChildOfClass("Animator") if animator then animator:Destroy() end
	model.Parent = World
	local hrp = model:WaitForChild("HumanoidRootPart") hrp.Anchored = true
	for _, p in ipairs(model:GetDescendants()) do if p:IsA("BasePart") then p.CanCollide = false end end
	if o.costume then o.costume(model) end
	local scale = o.scale or 1
	if scale ~= 1 then model:ScaleTo(scale) end
	local torso = model:FindFirstChild("Torso")
	local a = { name = name, model = model, hrp = hrp, scale = scale, skin = sk, o = o }
	a.motors = { RS = torso:FindFirstChild("Right Shoulder"), LS = torso:FindFirstChild("Left Shoulder"), RH = torso:FindFirstChild("Right Hip"), LH = torso:FindFirstChild("Left Hip"), N = torso:FindFirstChild("Neck") }
	a.base = {} for k, m in pairs(a.motors) do a.base[k] = m.C0 end
	a.headMat = model:FindFirstChild("Head")
	buildFace(a)
	a.props = {}
	ACT[name] = a
	return a
end
local function holdProp(a, side, p, offset)
	local arm = (side == "R") and "Right Arm" or "Left Arm"
	weldTo(a.model, arm, p, CFrame.new(0, -1 * a.scale, 0) * offset)
	return p
end

local CAST = {
	narr     = { skin = SKIN.b, shirt = CAT.RobloxJacket, pants = CAT.BlackJeans, scale = 0.8, costume = function(m) COSTUME.hair(m, "#5a3825", "spiky") COSTUME.scarf(m, "#d62839") COSTUME.tie(m) end },
	narrSwim = { skin = SKIN.b, shirt = CAT.PizzaShirt, pants = CAT.JeanShorts, faceAcc = tostring(CAT.OrangeShades), scale = 0.8, costume = function(m) COSTUME.hair(m, "#5a3825", "spiky") end },
	june     = { skin = SKIN.c, shirt = CAT.GuitarTee, pants = CAT.BlackJeansSneakers, scale = 0.68, costume = function(m) COSTUME.vest(m, "#d4a017", "#f5f05a") COSTUME.sleeves(m, "#d4a017") COSTUME.hair(m, "#2b1d14", "pigtails") COSTUME.fireHelmet(m) end },
	juneSwim = { skin = SKIN.c, shirt = CAT.PastelJacket, pants = CAT.JeanShortsWhite, faceAcc = tostring(CAT.OrangeShades), scale = 0.68, costume = function(m) COSTUME.hair(m, "#2b1d14", "pigtails") end },
	zeke     = { skin = SKIN.d, shirt = CAT.Motorcycle, pants = CAT.BlackJeans, scale = 0.66, costume = function(m) COSTUME.vest(m, "#3a6ea5") COSTUME.sleeves(m, "#3a6ea5") COSTUME.legs(m, "#1b2a55") COSTUME.policeHat(m) end },
	priya    = { skin = SKIN.e, shirt = CAT.TealShirt, pants = CAT.DarkGreenJeans, scale = 0.72, costume = function(m) COSTUME.vest(m, "#5bb7a3") COSTUME.legs(m, "#5bb7a3") COSTUME.surgeon(m) end },
	teen     = { skin = SKIN.a, shirt = CAT.DenimHoodie, pants = CAT.SkaterPants, hat = tostring(CAT.DownToEarthHair), scale = 1.05 },
	keeper   = { skin = SKIN.f, shirt = CAT.LovePizza, pants = CAT.JeanShorts, hat = tostring(CAT.RedCap), scale = 0.72 },
	mom      = { skin = SKIN.a, shirt = CAT.PurpleTeal, pants = CAT.BeautifulJeans, costume = function(m) COSTUME.vest(m, "#9b5de5") COSTUME.legs(m, "#9b5de5") COSTUME.hair(m, "#7a2e2e", "long") end },
	momR     = { skin = SKIN.a, shirt = CAT.PastelJacket, pants = CAT.JeanShortsWhite, faceAcc = tostring(CAT.Aviators), costume = function(m) COSTUME.hair(m, "#7a2e2e", "long") COSTUME.sunhat(m) end },
	momB     = { skin = SKIN.a, shirt = CAT.GreyStriped, pants = CAT.BlackJeansWhite, costume = function(m) COSTUME.hair(m, "#7a2e2e", "long") end },
	dad      = { skin = SKIN.b, shirt = CAT.BluePlaid, pants = CAT.DarkGreenJeans, costume = function(m) COSTUME.vest(m, "#4e79c4") COSTUME.legs(m, "#4e79c4") COSTUME.hair(m, "#2b1d14") end },
	dadR     = { skin = SKIN.b, shirt = CAT.PizzaShirt, pants = CAT.JeanShorts, faceAcc = tostring(CAT.Aviators), costume = function(m) COSTUME.hair(m, "#2b1d14") end },
	dadG     = { skin = SKIN.b, shirt = CAT.Motorcycle, pants = CAT.BlackJeans, costume = function(m) COSTUME.vest(m, "#ff7b00", "#e6ff3c") COSTUME.beanie(m) end },
	gran     = { skin = SKIN.a, shirt = CAT.PurpleTeal, pants = CAT.BeautifulJeans, neck = tostring(CAT.JadeNecklace), scale = 0.92, costume = function(m) COSTUME.vest(m, "#b39ddb") COSTUME.sleeves(m, "#b39ddb") COSTUME.hair(m, "#dcdcdc", "bun") COSTUME.glasses(m) end },
	granS    = { skin = SKIN.a, shirt = CAT.TealShirt, pants = CAT.JeanShorts, faceAcc = tostring(CAT.Aviators), scale = 0.92, costume = function(m) COSTUME.hair(m, "#dcdcdc", "bun") end },
	chef     = { skin = SKIN.d, shirt = CAT.SimplePattern, pants = CAT.BlackJeans, costume = function(m) COSTUME.vest(m, "#ffffff") COSTUME.sleeves(m, "#ffffff") COSTUME.chefHat(m) end },
	patient  = { skin = SKIN.a, shirt = CAT.GreenJersey, pants = CAT.JeanShorts, costume = function(m) COSTUME.vest(m, "#ffd166") COSTUME.legs(m, "#ffd166") end },
	customer = { skin = SKIN.c, shirt = CAT.GreenJersey, pants = CAT.BlackJeansSneakers, hat = tostring(CAT.BaseballCap) },
}
local kidLooks = {
	{ COSTUME.policeHat, "#3a6ea5", CAT.Motorcycle }, { COSTUME.fireHelmet, "#d4a017", CAT.GuitarTee }, { COSTUME.chefHat, "#ffffff", CAT.SimplePattern },
	{ nil, "#4361ee", CAT.BluePlaid, tostring(CAT.Visor) }, { nil, "#ff7b00", CAT.GreyStriped, tostring(CAT.RLogoCap) }, { COSTUME.surgeon, "#5bb7a3", CAT.TealShirt }, { COSTUME.fireHelmet, "#d4a017", CAT.GuitarTee } }
for i, k in ipairs(kidLooks) do
	CAST["k" .. (i - 1)] = { skin = ({ SKIN.a, SKIN.d, SKIN.b, SKIN.f, SKIN.c, SKIN.e, SKIN.a })[i], shirt = k[3], pants = CAT.BlackJeansSneakers, hat = k[4], scale = 0.66 + hash(i) * 0.08,
		costume = function(m) COSTUME.vest(m, k[2], i == 5 and "#e6ff3c" or nil) COSTUME.hair(m, ({ "#2b1d14", "#c1121f", "#111111", "#e9c46a", "#5a3825", "#111111", "#8d5a3b" })[i], i % 2 == 0 and "pigtails" or nil) if k[1] then k[1](m) end end }
end
local crowdShirts = { CAT.PizzaShirt, CAT.TealShirt, CAT.PastelJacket, CAT.LovePizza, CAT.GreenJersey, CAT.BluePlaid, CAT.PurpleTeal, CAT.GuitarTee }
local crowdHair = { "#2b1d14", "#7a2e2e", "#e9c46a", "#111111", "#8d5a3b", "#dcdcdc", "#c1121f" }
for i = 1, 20 do
	local skins = { SKIN.a, SKIN.b, SKIN.c, SKIN.d, SKIN.e, SKIN.f }
	CAST["crowd" .. i] = { skin = skins[i % 6 + 1], shirt = crowdShirts[i % 8 + 1], pants = (i % 2 == 0) and CAT.JeanShorts or CAT.JeanShortsWhite,
		faceAcc = (i % 2 == 1) and tostring((i % 4 == 1) and CAT.Aviators or CAT.OrangeShades) or "",
		costume = function(m) COSTUME.hair(m, crowdHair[i % 7 + 1], (i % 3 == 0) and "long" or ((i % 5 == 0) and "bun" or nil)) if i % 5 == 0 then COSTUME.sunhat(m) end end }
end
for name, o in pairs(CAST) do makeActor(name, o) end

-- held props
local function propPart(size, color, opts) opts = opts or {} opts.anchored = false return part(World, size, CFrame.new(), color, opts) end
local PROP = {}
if ACT.narr then
	PROP.gavel = holdProp(ACT.narr, "R", propPart(Vector3.new(0.95, 0.7, 0.7), "#6b3f1d", { mat = Enum.Material.Wood }), CFrame.new(0, -1.0, -0.2))
	holdProp(ACT.narr, "R", propPart(Vector3.new(0.2, 1.4, 0.2), "#8b5a2b", { mat = Enum.Material.Wood }), CFrame.new(0, -0.4, -0.2))
	PROP.flash = holdProp(ACT.narr, "L", propPart(Vector3.new(0.35, 1.0, 0.35), "#222222"), CFrame.new(0, -0.3, -0.3))
	PROP.flashLight = light(PROP.flash, "SpotLight", { Face = Enum.NormalId.Bottom, Range = 40, Angle = 30, Brightness = 0, Shadows = true, Color = C3("#fff2c8") })
end
if ACT.priya then PROP.scalpel = holdProp(ACT.priya, "R", propPart(Vector3.new(0.08, 0.7, 0.22), "#dfe6ee", { mat = Enum.Material.Metal }), CFrame.new(0, -0.5, 0)) end
if ACT.teen then for s = -1, 1, 2 do holdProp(ACT.teen, "R", propPart(Vector3.new(0.12, 0.5, 0.5), "#c0c6cc", { mat = Enum.Material.Metal }), CFrame.new(s * 0.3, 0.1, 0)) end end
if ACT.gran then PROP.crowbar = holdProp(ACT.gran, "R", propPart(Vector3.new(0.18, 3.2, 0.18), "#c1121f", { mat = Enum.Material.Metal }), CFrame.new(0, 1.2, 0)) end
if ACT.dadR then holdProp(ACT.dadR, "R", propPart(Vector3.new(0.5, 0.7, 0.5), "#ff7f50", { mat = Enum.Material.Glass, transparency = 0.2 }), CFrame.new(0, 0.1, 0)) end
if ACT.dadG then
	holdProp(ACT.dadG, "R", propPart(Vector3.new(0.16, 3.6, 0.16), "#aaaaaa", { mat = Enum.Material.Metal }), CFrame.new(0, 1.2, 0))
	local stop = propPart(Vector3.new(1.8, 1.8, 0.1), "#d62839") holdProp(ACT.dadG, "R", stop, CFrame.new(0, 3.1, 0))
	local g = Instance.new("SurfaceGui") g.Face = Enum.NormalId.Front g.Parent = stop
	local t = Instance.new("TextLabel") t.Size = UDim2.fromScale(1, 1) t.BackgroundTransparency = 1 t.Text = "STOP" t.TextScaled = true t.Font = Enum.Font.FredokaOne t.TextColor3 = Color3.new(1, 1, 1) t.Parent = g
end
if ACT.chef then holdProp(ACT.chef, "R", propPart(Vector3.new(0.05, 1.0, 0.22), "#dfe6ee", { mat = Enum.Material.Metal }), CFrame.new(0, -0.7, -0.2)) end
if ACT.customer then holdProp(ACT.customer, "R", propPart(Vector3.new(0.3, 1.3, 0.3), "#ff4d6d", { mat = Enum.Material.Glass }), CFrame.new(0, -0.6, 0)) end
PROP.sticks = {}
for _, n in ipairs({ "june", "k1", "k6" }) do if ACT[n] then local st = propPart(Vector3.new(0.08, 2.4, 0.08), "#8b5a2b") holdProp(ACT[n], "R", st, CFrame.new(0, -1.2, 0)) table.insert(PROP.sticks, st) end end
PROP.bike = group("Bike")
do local b = PROP.bike
	for _, z in ipairs({ -1.3, 1.3 }) do cyl(b, 0.75, 0.2, at(0, 0.8, z) * CFrame.Angles(0, 0, math.pi / 2), "#222222") end
	for s = -1, 1, 2 do cyl(b, 0.32, 0.15, at(s * 0.75, 0.35, -1.3) * CFrame.Angles(0, 0, math.pi / 2), "#ffffff") end
	part(b, Vector3.new(0.16, 0.16, 2.6), at(0, 1.4, 0), "#e63946") part(b, Vector3.new(1.5, 0.12, 0.12), at(0, 2.1, 1.0), "#dddddd") part(b, Vector3.new(0.7, 0.2, 0.9), at(0, 1.85, -0.7), "#111111")
	PROP.sirenR = part(b, Vector3.new(0.3, 0.25, 0.3), at(-0.3, 2.35, 1.0), "#ff2020", { mat = Enum.Material.Neon })
	PROP.sirenB = part(b, Vector3.new(0.3, 0.25, 0.3), at(0.3, 2.35, 1.0), "#2050ff", { mat = Enum.Material.Neon })
	b.WorldPivot = CFrame.new()
end
PROP.bottles = {}
for k = 1, 7 do table.insert(PROP.bottles, cyl(World, 0.22, 0.75, at(0, -60, 0), (k % 2 == 0) and "#ff9f1c" or "#ffd23f")) end

-------------------------------------------------------------------------------- per-frame actor control
local PARK = CFrame.new(0, -400, 0)
local WANT, SHOWN
local function use(name, set, x, y, z, ry)
	local a = ACT[name] if not a then return nil end
	a.used = true
	a.pose = { RS = { 0, 0 }, LS = { 0, 0 }, RH = 0, LH = 0, head = { 0, 0, 0 } }
	a.expr, a.talk, a.blink = "neutral", false, false
	a.root = CFrame.new(OX[set] + x, y + 3 * a.scale, z) * CFrame.Angles(0, (ry or 0) + math.pi, 0)
	return a
end
local function sitAt(name, set, x, hipY, z, ry)
	local a = use(name, set, x, 0, z, ry) if not a then return nil end
	a.root = CFrame.new(OX[set] + x, hipY + 1 * a.scale, z) * CFrame.Angles(0, (ry or 0) + math.pi, 0)
	a.pose.RH, a.pose.LH = math.pi / 2, math.pi / 2
	return a
end
-- lying on the back (head toward -z of the film's frame); rise 0 = flat, 1 = sitting up
local function lie(name, set, x, top, z, rise)
	local a = use(name, set, x, 0, z, 0) if not a then return nil end
	local tilt = (math.pi / 2) * (1 - rise)
	a.root = CFrame.new(OX[set] + x, top + lerp(0.5, 1.0, rise) * a.scale, z) * CFrame.Angles(0, math.pi, 0) * CFrame.Angles(tilt, 0, 0)
	a.pose.RH, a.pose.LH = rise * math.pi / 2, rise * math.pi / 2
	return a
end
local function walk(a, T, speed, amp)
	local s = math.sin(T * 9 * speed)
	a.pose.RH, a.pose.LH = s * amp, -s * amp
	a.pose.RS[1], a.pose.LS[1] = -s * amp * 0.9, s * amp * 0.9
	a.root = a.root * CFrame.new(0, math.abs(math.cos(T * 9 * speed)) * 0.12 * amp, 0)
end
local function idle(a, T) local b = math.sin(T * 2.2 + #a.name) * 0.03 a.pose.RS[2], a.pose.LS[2] = 0.05 + b, 0.05 + b end
local function applyActor(a, T)
	if not a.used then
		if a.hrp.CFrame ~= PARK then a.hrp.CFrame = PARK end
		return
	end
	a.hrp.CFrame = a.root
	local p, b, m = a.pose, a.base, a.motors
	if m.RS then m.RS.C0 = b.RS * CFrame.Angles(-p.RS[2], 0, p.RS[1]) end
	if m.LS then m.LS.C0 = b.LS * CFrame.Angles(-p.LS[2], 0, -p.LS[1]) end
	if m.RH then m.RH.C0 = b.RH * CFrame.Angles(0, 0, p.RH) end
	if m.LH then m.LH.C0 = b.LH * CFrame.Angles(0, 0, -p.LH) end
	if m.N then m.N.C0 = b.N * CFrame.Angles(p.head[1], p.head[3], p.head[2]) end
	-- face
	if a.shownExpr ~= a.expr then
		if a.shownExpr and a.faces[a.shownExpr] then a.faces[a.shownExpr].Visible = false end
		if a.faces[a.expr] then a.faces[a.expr].Visible = true end
		a.shownExpr = a.expr
	end
	local open = a.talk and math.sin(T * 26 + #a.name) > -0.1
	if a.talkFx.Visible ~= open then a.talkFx.Visible = open end
	local blink = a.blink or ((T + hash(#a.name) * 5) % 3.4 < 0.12 and a.expr ~= "sleep" and a.expr ~= "joy")
	if a.blinkFx.Visible ~= blink then a.blinkFx.Visible = blink end
end

-------------------------------------------------------------------------------- shared shot helpers
local town, OR_, office, shop, bed, base, living, resort = SET.town.d, SET.OR.d, SET.office.d, SET.shop.d, SET.bed.d, SET.base.d, SET.living.d, SET.resort.d
local function lightsOn(on) for _, w in ipairs(town.windows) do w.part.Color = on and C3("#ffe8a3") or C3("#8fa3bf") w.part.Material = on and Enum.Material.Neon or Enum.Material.Glass end end
local SNOW, SNOW_SHOWN = { "none", 0, 0 }, nil
local function snowAt(mode, x, z) SNOW = { mode, x, z } end
local function applySnow()
	local mode, x, z = SNOW[1], SNOW[2], SNOW[3]
	town.snow.CFrame = CFrame.new(x, 40, z)
	if SNOW_SHOWN == mode then return end
	SNOW_SHOWN = mode
	town.snowFx.Enabled = mode ~= "none"
	town.snow.CFrame = CFrame.new(x, 40, z)
	town.snowFx.Rate = (mode == "blizzard") and 900 or 220
	town.snowFx.Speed = (mode == "blizzard") and NumberRange.new(14, 18) or ((mode == "slow") and NumberRange.new(1, 1.5) or NumberRange.new(3, 4))
	town.snowFx.Acceleration = (mode == "blizzard") and Vector3.new(-30, 0, 0) or Vector3.new(0, 0, 0)
end
local function crowdOn(T, withParents)
	for i = 1, 20 do
		local f = resort.floats[i] local col, row = (i - 1) % 7, math.floor((i - 1) / 7)
		local x, z = -24 + col * 8 + (hash(i) - 0.5) * 3.5, -28 + row * 10 + (hash(i + 3) - 0.5) * 3
		local bob = math.sin(T * 1.6 + i) * 0.13
		f:PivotTo(CFrame.new(OX.resort + x, 0.6 + bob, z) * CFrame.Angles(0, hash(i + 7) * 6, 0))
		local c = sitAt("crowd" .. i, "resort", x, 0.9 + bob, z, (hash(i + 7) - 0.5) * 2.4)
		if c then c.pose.RS[1] = (i % 3 == 0) and 2.9 + math.sin(T * 3 + i) * 0.2 or 0.6 c.pose.LS[2] = 0.4 c.expr = ({ "happy", "joy", "smug", "grin" })[i % 4 + 1] end
	end
	if withParents then
		local mb = math.sin(T * 1.6 + 0.4) * 0.12
		resort.momFloat:PivotTo(CFrame.new(OX.resort - 4, 0.6 + mb, 4.5) * CFrame.Angles(0, math.pi, 0))
		local m = sitAt("momR", "resort", -4, 0.9 + mb, 4.5, 0) if m then m.pose.LS[2] = 0.5 m.expr = "happy" end
		local db = math.sin(T * 1.6 + 1.1) * 0.12
		resort.dadFloat:PivotTo(CFrame.new(OX.resort + 4, 0.6 + db, 3.2))
		local d = sitAt("dadR", "resort", 4, 0.9 + db, 3.2, -0.25) if d then d.pose.RS[1] = 1.0 d.expr = "happy" end
	end
end
WANT, SHOWN = {}, {}
local GROUPS = { truck = town.truck, trail = town.trail, campfire = town.campfire, dummies = bed.dummies, price = shop.price, bank = shop.bank }
local function applyGroups() for k, inst in pairs(GROUPS) do if SHOWN[k] ~= WANT[k] then setVisible(inst, WANT[k]) SHOWN[k] = WANT[k] end end end
local function park(model) model:PivotTo(CFrame.new(0, -300, 0)) end
local function resetProps()
	park(PROP.bike) for _, b in ipairs(PROP.bottles) do b.CFrame = CFrame.new(0, -60, 0) end
	if PROP.flashLight then PROP.flashLight.Brightness = 0 end
	for _, f in ipairs(resort.floats) do park(f) end park(resort.momFloat) park(resort.dadFloat) park(resort.granFloat) park(resort.kidFloats[1]) park(resort.kidFloats[2])
	resort.flyHam.CFrame = CFrame.new(OX.resort, -50, 0)
	base.doorL.CFrame = CFrame.new(base.doorX - 1.5, 4.5, -11.35) base.doorR.CFrame = CFrame.new(base.doorX + 1.5, 4.5, -11.35)
	resort.edl.CFrame = CFrame.new(OX.resort - 4.5, 4.5, 37.1) resort.edr.CFrame = CFrame.new(OX.resort + 4.5, 4.5, 37.1)
	base.button.CFrame = base.buttonBase base.kpCover.CFrame = base.kpCoverBase base.kpCover.Transparency = 0 base.sparkFx.Rate = 0 base.kpScreen.Color = C3("#ff3b3b")
	bed.blanket.CFrame = CFrame.new(OX.bed + 3, 3.62, -2.7)
	WANT = { truck = false, trail = false, campfire = false, dummies = false, price = true, bank = false }
	shop.box.Transparency = 1 OR_.stool.Transparency = 1
	bed.wall.Color = C3("#8e7dbe")
	for _, n in ipairs({ "mom", "dad" }) do if ACT[n] then ACT[n].model.Head.Color = ACT[n].skin end end
	snowAt("none", 0, 0)
end

-------------------------------------------------------------------------------- the 36 shots (timed to the lines)
local SHOTS = {}
local function S(run) table.insert(SHOTS, { run = run }) end

-- 1  In my town, grown-ups sleep all winter.
S(function(t, u, T)
	setEnv("dusk") snowAt("light", 0, 0)
	for _, w in ipairs(town.windows) do local off = 0.35 + ((w.idx * 7) % 10) * 0.16 local on = t < off
		w.part.Material = on and Enum.Material.Neon or Enum.Material.Glass w.part.Color = on and C3("#ffe8a3") or C3("#3b4466") end
end)
-- 2  So the kids run everything.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", 0, 0)
	local z0 = -4 + t * 2.4
	local pos = { { -1.6, 0 }, { 0, 0.6 }, { 1.6, 0 }, { -2.6, -2.4 }, { 0, -2.0 }, { 2.6, -2.4 } }
	for i = 1, 6 do local k = use("k" .. (i - 1), "town", pos[i][1], 0, z0 + pos[i][2], 0)
		if k then walk(k, T + i * 0.13, 0.9, 0.55) k.expr = (i % 2 == 0) and "grin" or "determined" end end
end)
-- 3  Our police chief is seven.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", 0, 14)
	local z = 14 - t * 5
	PROP.bike:PivotTo(CFrame.new(2.2, 0, z) * CFrame.Angles(0, math.pi, 0))
	local blink = math.floor(T * 6) % 2 == 0
	PROP.sirenR.Material = blink and Enum.Material.Neon or Enum.Material.SmoothPlastic PROP.sirenB.Material = blink and Enum.Material.SmoothPlastic or Enum.Material.Neon
	local c = sitAt("zeke", "town", 2.2, 1.95, z - 0.5, math.pi)
	if c then c.pose.RH = 1.2 + math.sin(t * 12) * 0.5 c.pose.LH = 1.2 - math.sin(t * 12) * 0.5 c.pose.RS[1], c.pose.LS[1] = 1.15, 1.15 c.expr = "determined" end
end)
-- 4  ZEKE: You're under arrest for being tall.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", 5, 4)
	PROP.bike:PivotTo(CFrame.new(1.0, 0, 7.5) * CFrame.Angles(0, 0.5, 0))
	local teen = use("teen", "town", 6.0, 0.3, 4, -math.pi / 2 + 0.55)
	if teen then teen.pose.RS[1], teen.pose.LS[1] = 1.35, 1.35 teen.expr = "worried" teen.pose.head[1] = 0.25 end
	local z = use("zeke", "town", 3.9, math.abs(math.sin(t * 7)) * 0.35, 4.4, math.pi / 2 - 0.6)
	if z then z.pose.RS[1], z.pose.LS[1] = 2.7, 2.7 z.expr = "angry" z.talk = t > 0.1 z.pose.head[1] = -0.35 end
end)
-- 5  Our surgeon is nine.
S(function(t, u, T)
	setEnv("inside") OR_.stool.Transparency = 0
	local p = lie("patient", "OR", 0, 3.7, 1.0, 0) if p then p.expr = "worried" end
	local c = use("priya", "OR", 2.9, 2.2, -0.6, -math.pi / 2 + 0.7) if c then idle(c, T) c.expr = "grin" c.pose.RS[1] = 1.8 end
end)
-- 6  PRIYA: Which side is the heart on?
S(function(t, u, T)
	setEnv("inside") OR_.stool.Transparency = 0
	local p = lie("patient", "OR", 0, 3.7, 1.0, 0) if p then p.expr = "shocked" end
	local c = use("priya", "OR", 2.9, 2.2, -0.6, -math.pi / 2 + 0.75)
	if c then c.expr = "squint" c.talk = t > 0.1 c.pose.RS[1] = 2.2 + math.sin(t * 3) * 0.15 c.pose.head[3] = math.sin(t * 4) * 0.22 c.pose.LS[1] = 0.6 c.pose.LS[2] = 0.4 end
end)
-- 7  This year, I'm mayor. I'm eleven.
S(function(t, u, T)
	setEnv("inside") PROP.flashLight.Brightness = 0
	local c = sitAt("narr", "office", 0, 4.45, -2.75, 0)
	if c then c.pose.RH = 0.45 + math.sin(t * 6) * 0.4 c.pose.LH = 0.45 - math.sin(t * 6) * 0.4 c.pose.RS[1], c.pose.LS[1] = 0.9, 0.9 c.expr = "grin" c.pose.head[3] = math.sin(t * 2) * 0.05 end
	for _, g in ipairs(office.gummies) do g.part.CFrame = g.base end
end)
-- 8  First law: money is now candy.   (IMPACT: gavel at 0.55s)
S(function(t, u, T)
	setEnv("inside")
	local c = sitAt("narr", "office", -0.9, 4.5, -0.95, -math.pi / 2)
	local slam = 0.55
	if c then
		c.expr = "fierce" c.pose.LS[1] = 0.3
		c.pose.RS[1] = (t < slam) and lerp(1.4, 2.9, easeOut(seg(t, 0, slam - 0.08))) or lerp(2.9, 0.95, seg(t, slam - 0.08, slam) ^ 3)
	end
	for _, g in ipairs(office.gummies) do
		local k = t - slam
		local up = (k > 0) and math.max(0, math.sin(k * 9) * math.exp(-k * 4) * (0.6 + hash(g.k) * 1.2)) or 0
		g.part.CFrame = g.base * CFrame.new(0, up, 0) * CFrame.Angles(0, 0, (k > 0) and k * 4 * (hash(g.k + 5) - 0.5) or 0)
	end
end)
-- 9  By December, a gummy worm cost forty bucks.
S(function(t, u, T)
	setEnv("inside") shop.box.Transparency = 0
	local c = use("keeper", "shop", 2.4, 1.3, -0.8, -0.3) if c then idle(c, T) c.expr = "smug" c.pose.LS[1] = 0.5 c.pose.LS[2] = 0.5 end
	shop.worm:PivotTo(CFrame.new(OX.shop, 4.75, 2) * CFrame.Angles(0, t * 1.5, 0))
end)
-- 10 My little sister June ran the fire department.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", -2, -3) WANT.truck = true
	town.siren.Material = (math.floor(T * 5) % 2 == 0) and Enum.Material.Neon or Enum.Material.SmoothPlastic
	local j = use("june", "town", -1.8, 4.68, -3.5, 0.35) if j then j.pose.RS[2], j.pose.LS[2] = 0.7, 0.7 j.pose.RS[1], j.pose.LS[1] = 0.2, 0.2 j.expr = "grin" end
	local a = use("k1", "town", 1.6, 0, 1.5, -0.4) if a then a.expr = "happy" a.pose.RS[1] = 2.8 end
	local b = use("k6", "town", -5.6, 0, 0.5, 0.5) if b then b.expr = "grin" b.pose.LS[1] = 2.8 end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 1 end
end)
-- 11 JUNE: We don't put them out. We just watch.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", -18, 0) WANT.campfire = true
	local spots = { { "june", -17.2, 2.0, -2.47 }, { "k1", -15.4, -0.2, -2.13 }, { "k6", -19.0, 3.8, -2.74 } }
	for i, s in ipairs(spots) do local k = sitAt(s[1], "town", s[2], 0.6, s[3], s[4])
		if k then k.pose.RS[1] = 1.25 + math.sin(T * 2 + i) * 0.06 k.pose.LS[1] = 0.4 k.expr = (i == 1) and "smug" or "happy" end end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 0 end
	if ACT.june then ACT.june.talk = t > 0.1 ACT.june.pose.head[2] = 0.2 end
end)
-- 12 Every night, Mom and Dad snored. In sunscreen.
S(function(t, u, T)
	setEnv("night") bed.lamp.Brightness = 2.2
	local m = lie("mom", "bed", 0.9, 2.8, -6.0, 0) if m then m.expr = "sleep" m.pose.head[3] = 0.15 end
	local d = lie("dad", "bed", 5.1, 2.8, -6.0, 0) if d then d.expr = "sleep" d.pose.head[3] = -0.15 end
	for _, n in ipairs({ "mom", "dad" }) do if ACT[n] then ACT[n].model.Head.Color = C3("#fbfbf6") end end
	local n = use("narr", "bed", 11.6, 0, 5.6, -math.pi / 2 - 0.55) if n then n.expr = "squint" n.pose.head[3] = 0.3 end
end)
-- 13 Then March came. The snow melted.
S(function(t, u, T)
	setEnv("melt") lightsOn(false)
	local k = math.max(0, t - 0.7)
	town.slab.CFrame = CFrame.new(-8.4 + k * k * 4.5, 7.2 - k * k * 3.2 - ((k > 0.55) and (k - 0.55) ^ 2 * 14 or 0), 12) * CFrame.Angles(0, 0, -0.62 - k * 1.2)
	for i, dr in ipairs(town.drops) do local p = (T * 1.1 + i * 0.37) % 1 dr.CFrame = CFrame.new(-7.25, 5 - p * p * 5, 9 + (i - 1) * 1.3) end
	for _, n in ipairs({ "mom", "dad" }) do if ACT[n] then ACT[n].model.Head.Color = ACT[n].skin end end
end)
-- 14 The grown-ups should've woken up.
S(function(t, u, T)
	setEnv("morning") bed.lamp.Brightness = 0.3
	bed.clock:PivotTo(CFrame.new(OX.bed - 3.2, 3.65 + math.abs(math.sin(T * 30)) * 0.15, -8.2) * CFrame.Angles(0, 0, math.sin(T * 60) * 0.12))
end)
-- 15 Instead, every bed in town was empty.
S(function(t, u, T)
	setEnv("morning") bed.lamp.Brightness = 0.3
	local cut = math.min(2, math.floor(t / (2.6 / 3)))
	bed.wall.Color = C3(({ "#5e8bc0", "#c77d8e", "#7fb069" })[cut + 1])
end)
-- 16 Just pillows, shaped like people.
S(function(t, u, T)
	setEnv("morning") bed.wall.Color = C3("#8e7dbe") WANT.dummies = true
	local pull = easeOut(seg(t, 0.25, 0.75))
	bed.blanket.CFrame = CFrame.new(OX.bed + 3 + pull * 7.5, 3.5 + math.sin(pull * math.pi) * 2.5, -2.7) * CFrame.Angles(0, 0, -pull * 1.3)
	local n = use("narr", "bed", 9.6, 0, -2.5, -math.pi / 2)
	if n then n.pose.RS[1], n.pose.LS[1] = lerp(1.3, 2.4, pull), lerp(1.3, 2.4, pull) n.expr = (t > 0.7) and "shocked" or "determined" end
end)
-- 17 And a trail of sunscreen bottles to town hall.
S(function(t, u, T)
	setEnv("dusk") lightsOn(false) snowAt("light", 0, -25) WANT.trail = true
	local zN = -14 - t * 2.4
	local n = use("narr", "town", -2.4, 0, zN - 3, math.pi) if n then walk(n, T, 0.75, 0.55) n.expr = "determined" end
	local j = use("june", "town", -0.8, 0, zN - 2.2, math.pi) if j then walk(j, T + 0.2, 0.85, 0.6) end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 1 end
end)
-- 18 Behind the boiler: a button. "Staff only."
S(function(t, u, T)
	setEnv("base") base.bulb.Brightness = 1.2 + math.max(0, math.noise(T * 6)) * 1.2
	local n = use("narr", "base", 2.2, 0, 0.5, math.pi - 0.35) if n then walk(n, T, 0.4, 0.25) n.expr = "worried" n.pose.LS[1] = 1.45 + math.sin(t * 2) * 0.05 end
	PROP.flashLight.Brightness = 6
	local j = use("june", "base", 4.2, 0, 2.2, math.pi - 0.2) if j then j.expr = "shocked" idle(j, T) j.pose.LS[1] = 0.6 end
	base.button.Color = (math.sin(T * 6) > 0) and C3("#ff3b3b") or C3("#e63946")
end)
-- 19 June pushed it.   (IMPACT: button at 0.55s)
S(function(t, u, T)
	setEnv("base") base.bulb.Brightness = 2.4
	local jump = math.max(0, math.sin(seg(t, 0.15, 0.75) * math.pi)) * 1.3
	local j = use("june", "base", 0.4, jump, -10.3, math.pi) if j then j.pose.RS[1] = lerp(0.4, 3.0, easeOut(seg(t, 0.1, 0.45))) j.pose.RS[2] = 0.35 j.expr = "grin" end
	local n = use("narr", "base", -3.2, 0, -5.8, math.pi + 0.45) if n then n.pose.LS[1], n.pose.RS[1] = 1.7, 1.6 n.expr = "shocked" end
	PROP.flashLight.Brightness = 6
	if t > 0.55 then base.button.CFrame = base.buttonBase * CFrame.new(0, -0.15, 0) end
end)
-- 20 The elevator opened on palm trees.   (DING at 0s)
S(function(t, u, T)
	setEnv("resort")
	local open = easeInOut(seg(t, 0.45, 1.35))
	resort.edl.CFrame = CFrame.new(OX.resort - 1.5 - open * 3, 4.5, 37.1) resort.edr.CFrame = CFrame.new(OX.resort + 1.5 + open * 3, 4.5, 37.1)
	local a = use("narr", "resort", -1.05, 0.3, 37.9, math.pi) if a then idle(a, T) a.expr = "shocked" end
	local j = use("june", "resort", 1.1, 0.3, 38.1, math.pi) if j then idle(j, T) j.expr = "shocked" end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 1 end
end)
-- 21 A wave pool. A guy carving a ham.
S(function(t, u, T)
	setEnv("resort") crowdOn(T, true)
	local ch = use("chef", "resort", -24, 0, 20.6, math.pi) if ch then ch.expr = "joy" ch.pose.RS[1] = 1.2 + math.sin(T * 14) * 0.25 ch.pose.LS[1] = 0.9 end
end)
-- 22 And every grown-up in town. On a pool float.
S(function(t, u, T) setEnv("resort") crowdOn(T, true) end)
-- 23 MOM: ...You weren't supposed to find the elevator.
S(function(t, u, T)
	setEnv("resort") crowdOn(T, true)
	local m = ACT.momR if m then
		local dn = easeInOut(seg(t, 0.25, 0.9))
		m.expr = (t < 0.25) and "happy" or "deadpan" m.talk = t > 0.95 m.pose.head[1] = lerp(0, 0.18, dn)
		m.pose.RS[1] = (t < 0.9) and lerp(0.4, 2.6, seg(t, 0.15, 0.35)) * (1 - seg(t, 0.8, 1.0)) or 0.3
	end
end)
-- 24 DAD: It's called hibernation, sweetie.
S(function(t, u, T)
	setEnv("resort") crowdOn(T, true)
	local d = ACT.dadR if d then d.talk = t > 0.55 d.expr = "happy" d.pose.RS[1] = (t < 0.5) and 2.5 or lerp(2.5, 1.0, seg(t, 0.5, 0.8)) d.pose.RS[2] = (t < 0.5) and 0.45 or 0.2 end
end)
-- 25 Every winter. Since before I was born.
S(function(t, u, T)
	setEnv("resort") crowdOn(T, true)
	Lighting.Brightness = lerp(3.4, 1.4, easeInOut(u)) cc.Saturation = lerp(0.25, -0.5, u)
	local n = use("narr", "resort", 0, 0.45, 14.5, math.pi) if n then n.expr = (t < 1.6) and "deadpan" or "sad" end
	local j = use("june", "resort", 2.2, 0.45, 15.5, math.pi + 0.3) if j then j.expr = "sad" j.pose.head[2] = 0.5 end
	currentEnv = nil -- force a lighting reset next shot
end)
-- 26 So we woke the one grown-up they left behind.
S(function(t, u, T)
	setEnv("fireside")
	local rock = math.sin(T * 2.2) * 0.07
	living.rocker:PivotTo(living.rockerBase * CFrame.Angles(rock, 0, 0))
	local g = sitAt("gran", "living", 2, 3.1, -1.8, -0.35) if g then g.root = g.root * CFrame.Angles(rock, 0, 0) g.expr = "sleep" g.pose.head[1] = 0.35 g.pose.head[3] = 0.2 g.pose.RS[1], g.pose.LS[1] = 0.9, 0.9 end
	if PROP.crowbar then PROP.crowbar.Transparency = 1 end
	local sh = math.sin(t * 30) * 0.15
	local n = use("narr", "living", -0.9, 0, -1.0, math.pi / 2 - 0.2) if n then n.pose.RS[1], n.pose.LS[1] = 1.5 + sh, 1.5 + sh n.expr = "determined" end
	local j = use("june", "living", 4.8, 0, -1.4, -math.pi / 2 + 0.2) if j then j.pose.RS[1], j.pose.LS[1] = 1.6 - sh, 1.6 - sh j.expr = "grin" end
end)
-- 27 GRANDMA: They said I was too old for the slides.   (IMPACT: eyes snap at 0.3s)
S(function(t, u, T)
	setEnv("fireside")
	local g = sitAt("gran", "living", 2, 3.1, -1.8, -0.35)
	if g then g.pose.RS[1], g.pose.LS[1] = 0.9, 0.9 g.expr = (t < 0.3) and "sleep" or "fierce" g.talk = t > 0.65 g.pose.head[1] = (t < 0.3) and 0.35 or 0 end
	if PROP.crowbar then PROP.crowbar.Transparency = 1 end
end)
-- 28 And the three of us fought back.   (slow motion)
S(function(t, u, T)
	setEnv("hero") lightsOn(true) snowAt("slow", 0, 10)
	local tt, z0 = T * 0.32, 12 - t * 1.0
	local g = use("gran", "town", 0, 0, z0, math.pi) if g then walk(g, tt, 1, 0.45) g.pose.RS[1] = 0.55 g.expr = "fierce" end
	if PROP.crowbar then PROP.crowbar.Transparency = 0 end
	local n = use("narr", "town", -2.4, 0, z0 + 0.6, math.pi) if n then walk(n, tt + 0.3, 1, 0.5) n.expr = "determined" end
	local j = use("june", "town", 2.2, 0, z0 + 0.8, math.pi) if j then walk(j, tt + 0.6, 1, 0.5) j.expr = "fierce" end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 1 end
end)
-- 29 Grandma changed the elevator code.   (IMPACT: crowbar pry at 0.05s)
S(function(t, u, T)
	setEnv("base") base.bulb.Brightness = 3
	base.kpCover.CFrame = base.kpCoverBase * CFrame.new(-0.85, 0, 0) * CFrame.Angles(0, -easeOut(seg(t, 0.05, 0.3)) * 1.6, 0) * CFrame.new(0.85, 0, 0)
	base.kpCover.Transparency = (t < 0.32) and 0 or 1
	base.sparkFx.Rate = (t < 0.9) and 120 or 0
	base.kpScreen.Color = (t < 1.6) and ((math.floor(T * 8) % 2 == 0) and C3("#ffb703") or C3("#ff7b00")) or C3("#38f06a")
	local g = use("gran", "base", 10.6, 0, -9.4, 1.45) if g then g.pose.RS[2] = 1.25 + ((t < 0.4) and math.sin(t * 40) * 0.08 or math.abs(math.sin(t * 18)) * 0.12) g.pose.RS[1] = 0.3 g.pose.LS[1] = 0.4 g.pose.head[2] = -0.5 g.expr = "fierce" end
	if PROP.crowbar then PROP.crowbar.Transparency = 0 end
end)
-- 30 June hid the sunscreen.
S(function(t, u, T)
	setEnv("day") lightsOn(true) snowAt("light", 4, 14)
	local j = use("june", "town", 6.3, 0.3, 14, -math.pi / 2) if j then local k = lerp(1.2, 1.9, easeOut(seg(t, 0.1, 0.4))) j.pose.RS[1], j.pose.LS[1] = k, k j.expr = "smug" end
	for i, b in ipairs(PROP.bottles) do local d = t - 0.2 - (i - 1) * 0.09
		if d < 0 then b.CFrame = CFrame.new(5.4 + (hash(i) - 0.5) * 0.5, 2.2 + i * 0.15, 14 + (hash(i + 1) - 0.5) * 0.9) * CFrame.Angles(0, 0, 1.4)
		else local y = 2.2 + i * 0.15 - 9 * d * d b.CFrame = (y > -0.6) and CFrame.new(5.4 - d * 1.2, y, 14 + (hash(i + 1) - 0.5) * 1.4) * CFrame.Angles(d * 8, d * 5, 1.4 + d * 3) or CFrame.new(0, -60, 0) end
	end
	for _, st in ipairs(PROP.sticks) do st.Transparency = 1 end
end)
-- 31 And I passed one more law.
S(function(t, u, T)
	setEnv("inside")
	local n = use("narr", "office", 1.0, 4.5, 0.4, 0.2) if n then n.expr = "determined" n.pose.RS[1] = lerp(1.6, 3.05, backOut(seg(t, 0.1, 0.5))) n.pose.LS[2] = 0.5 idle(n, T) end
	for _, g in ipairs(office.gummies) do g.part.CFrame = g.base end
end)
-- 32 This winter, the grown-ups run the town.   (IMPACT: they bolt upright ~1.0s)
S(function(t, u, T)
	setEnv("morning") Lighting.Brightness = 1.6 bed.wall.Color = C3("#8e7dbe")
	local function wake(name, x, o)
		local k = t - o
		local a = lie(name, "bed", x, 2.8, -6.0, easeOut(seg(k, 1.0, 1.25)))
		if a then a.expr = (k < 0.45) and "sleep" or ((k < 0.95) and "neutral" or "shocked") a.blink = (k > 0.55 and k < 0.63) or (k > 0.74 and k < 0.8) a.model.Head.Color = a.skin end
	end
	wake("mom", 0.9, 0) wake("dad", 5.1, 0.12)
	if t > 0.5 then bed.clock:PivotTo(CFrame.new(OX.bed - 3.2, 3.65, -8.2) * CFrame.Angles(0, 0, math.sin(T * 60) * 0.12)) end
	currentEnv = nil
end)
-- 33 Dad's the crossing guard.
S(function(t, u, T)
	setEnv("blizzard") lightsOn(true) snowAt("blizzard", 2, 20)
	local d = use("dadG", "town", 2.5, -0.55, 20.5, 0.15)
	if d then d.expr = "sad" d.pose.RS[1] = 0.35 d.pose.RS[2] = 0.25 d.root = d.root * CFrame.new(math.sin(T * 50) * 0.03, 0, 0) d.pose.head[3] = math.sin(T * 47) * 0.04 end
end)
-- 34 Mom runs the candy bank.
S(function(t, u, T)
	setEnv("inside") WANT.price = false WANT.bank = true
	local m = use("momB", "shop", 0, 0, -0.6, 0) if m then m.expr = "angry" m.pose.LS[2] = 0.9 + math.sin(T * 6) * 0.1 m.pose.RS[2] = 0.9 - math.sin(T * 6) * 0.1 m.pose.LS[1], m.pose.RS[1] = 0.5, 0.5 m.pose.head[3] = math.sin(T * 5) * 0.08 end
	local c = use("customer", "shop", 3.4, 0, 6.0, math.pi + 0.35) if c then c.pose.RS[1] = 1.6 c.expr = "smug" idle(c, T) end
end)
-- 35 And we're downstairs.   (doors thunk shut ~1.45s)
S(function(t, u, T)
	setEnv("base") base.bulb.Brightness = 0.8
	local cl = easeInOut(seg(t, 0.55, 1.45))
	base.doorL.CFrame = CFrame.new(base.doorX - 1.5 - (1 - cl) * 3, 4.5, -11.35) base.doorR.CFrame = CFrame.new(base.doorX + 1.5 + (1 - cl) * 3, 4.5, -11.35)
	local g = use("granS", "base", 8, 0.2, -15.0, 0) if g then g.expr = "smug" g.pose.RS[1] = 2.8 + math.sin(T * 10) * 0.25 g.pose.RS[2] = 0.3 end
	local n = use("narrSwim", "base", 6.4, 0.2, -14.6, 0.2) if n then n.expr = "grin" n.pose.LS[1] = 2.8 + math.sin(T * 10 + 1) * 0.25 end
	local j = use("juneSwim", "base", 9.6, 0.2, -14.6, -0.2) if j then j.expr = "joy" j.pose.RS[1] = 2.8 + math.sin(T * 10 + 2) * 0.25 end
end)
-- 36 GRANDMA: Pass the ham.
S(function(t, u, T)
	setEnv("resort") crowdOn(T, false)
	local bob = math.sin(T * 1.6) * 0.12
	resort.granFloat:PivotTo(CFrame.new(OX.resort - 2, 0.6 + bob, 6) * CFrame.Angles(0, math.pi, 0))
	local g = sitAt("granS", "resort", -2, 0.9 + bob, 6, 0) if g then g.pose.RS[1] = 1.4 g.pose.RS[2] = 0.3 g.pose.LS[1] = 0.6 g.pose.LS[2] = 0.7 g.expr = (t > 1.5) and "joy" or "smug" g.talk = t > 0.2 and t < 1.0 end
	resort.kidFloats[1]:PivotTo(CFrame.new(OX.resort - 8.5, 0.6 + math.sin(T * 1.6 + 1) * 0.12, 3))
	resort.kidFloats[2]:PivotTo(CFrame.new(OX.resort + 5, 0.6 + math.sin(T * 1.6 + 2) * 0.12, 4.5))
	local n = sitAt("narrSwim", "resort", -8.5, 0.9, 3, 0.4) if n then n.expr = "joy" n.pose.RS[1] = 1.2 end
	local j = sitAt("juneSwim", "resort", 5, 0.9, 4.5, -0.4) if j then j.expr = "grin" j.pose.RS[1] = 1.2 end
	local h = easeOut(seg(t, 0.9, 1.5))
	if t > 0.9 then resort.flyHam.CFrame = CFrame.new(OX.resort + lerp(6, -0.6, h), 4.2 + math.sin(h * math.pi) * 1.8, lerp(9, 8.2, h)) * CFrame.Angles(0, 0, (1 - h) * 4) end
end)

-------------------------------------------------------------------------------- clock + playback
assert(#SHOTS == #DUR, "WinterSleep: shot count and DUR table differ")
local STARTS, acc = {}, 0
for i = 1, #DUR do STARTS[i] = acc acc = acc + DUR[i] end
local TOTAL = acc + END_CARD

task.wait(LOAD_BUFFER)
local start = workspace:GetServerTimeNow() + PREROLL
ReplicatedStorage:SetAttribute("WS_Total", TOTAL)
ReplicatedStorage:SetAttribute("WS_Start", start)

local lastShot = 0
RunService.Heartbeat:Connect(function()
	local T = workspace:GetServerTimeNow() - start
	for _, a in pairs(ACT) do a.used = false end
	resetProps()
	if T >= 0 and T < acc then
		local i = lastShot > 0 and lastShot or 1
		while i < #DUR and T >= STARTS[i] + DUR[i] do i = i + 1 end
		while i > 1 and T < STARTS[i] do i = i - 1 end
		lastShot = i
		local t = T - STARTS[i]
		SHOTS[i].run(t, t / DUR[i], T)
	end
	applyGroups() applySnow()
	for _, a in pairs(ACT) do applyActor(a, math.max(T, 0)) end
end)
