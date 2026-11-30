--[[
  WINTER SLEEP  ("In my town" #4)  -  CAMERA LOCALSCRIPT
  Put this LocalScript in StarterPlayer > StarterPlayerScripts. Needs WinterSleepServer in ServerScriptService.

  * 3-second black pre-roll, then a fade in
  * Every shot's camera move (dolly, crane, orbit, push-in, whip pan, crash zoom, slow-mo low angle)
  * Camera shake on impacts: gavel slam, button press, elevator DING, Grandma's eye snap,
    crowbar pry, parents bolting upright, elevator doors thunking shut, plus the ringing alarm clock
  * Word-by-word captions with speaker tags (set CAPTIONS = false to hide), end card
  Timing comes from the server's ReplicatedStorage attribute "WS_Start".
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")

local CAPTIONS = true

-- MUST match the server's DUR table
local DUR = {2.2,1.9,1.9,2.3,1.6,2.3,2.4,2.2,2.8,2.7,3.0,3.0,2.3,2.0,2.6,2.3,3.0,2.7,1.4,3.0,2.6,2.8,3.0,2.2,3.0,2.8,2.9,3.0,2.0,1.8,2.1,2.6,1.8,2.0,1.8,2.4}
local END_CARD = 1.6
local OX = { town = 0, OR = 200, office = 300, shop = 400, bed = 500, base = 600, living = 700, resort = 1000 }

-- Lines (words in *stars* are highlighted) and speakers
local LINES = {
	{ "In my town, grown-ups *sleep* all *winter*." }, { "So the *kids* run *everything*." }, { "Our police chief is *seven*." },
	{ "You're under *arrest* for being *tall*.", "ZEKE" }, { "Our surgeon is *nine*." }, { "Which side is the *heart* on?", "PRIYA" },
	{ "This year, I'm *mayor*. I'm *eleven*." }, { "First law: money is now *candy*." }, { "By December, a *gummy worm* cost *forty bucks*." },
	{ "My little sister *June* ran the *fire department*." }, { "We don't put them *out*. We just *watch*.", "JUNE" },
	{ "Every night, Mom and Dad *snored*. In *sunscreen*." }, { "Then *March* came. The snow *melted*." }, { "The grown-ups *should've* woken up." },
	{ "Instead, every bed in town was *empty*." }, { "Just pillows, shaped like *people*." }, { "And a trail of *sunscreen bottles* to *town hall*." },
	{ "Behind the boiler: a *button*. \"*Staff* *only*.\"" }, { "June *pushed* it." }, { "The elevator opened on *palm trees*." },
	{ "A *wave pool*. A guy carving a *ham*." }, { "And every *grown-up* in town. On a *pool float*." },
	{ "...You weren't supposed to find the *elevator*.", "MOM" }, { "It's called *hibernation*, sweetie.", "DAD" },
	{ "Every winter. Since before I was *born*." }, { "So we woke the one grown-up they *left behind*." },
	{ "They said I was too old for the *slides*.", "GRANDMA" }, { "And the three of us *fought back*." }, { "Grandma changed the elevator *code*." },
	{ "June hid the *sunscreen*." }, { "And I passed *one more* law." }, { "This winter, the *grown-ups* run the town." },
	{ "Dad's the *crossing guard*." }, { "Mom runs the *candy bank*." }, { "And *we're* downstairs." }, { "Pass the *ham*.", "GRANDMA" },
}
local SPK = { ZEKE = "#7cc6ff", PRIYA = "#7df0c4", JUNE = "#ffa94d", MOM = "#ff9ed2", DAD = "#5ce1e6", GRANDMA = "#cdb4ff" }

-------------------------------------------------------------------------------- math
local function clamp(x, a, b) return math.clamp(x, a or 0, b or 1) end
local function lerp(a, b, t) return a + (b - a) * t end
local function seg(t, a, b) return clamp((t - a) / (b - a)) end
local function easeOut(t) t = clamp(t) return 1 - (1 - t) ^ 3 end
local function easeInOut(t) t = clamp(t) if t < 0.5 then return 4 * t * t * t end return 1 - (-2 * t + 2) ^ 3 / 2 end
local function backOut(t) t = clamp(t) local c1, c3 = 1.70158, 2.70158 return 1 + c3 * (t - 1) ^ 3 + c1 * (t - 1) ^ 2 end
local function hash(n) local s = math.sin(n * 127.1 + 311.7) * 43758.5453 return s - math.floor(s) end

-------------------------------------------------------------------------------- camera per shot
-- Each entry returns world position, look-at target and vertical field of view.
local function v(set, x, y, z) return Vector3.new(OX[set] + x, y, z) end
local function L(set, A, B, k)
	return v(set, lerp(A[1], B[1], k), lerp(A[2], B[2], k), lerp(A[3], B[3], k)), v(set, lerp(A[4], B[4], k), lerp(A[5], B[5], k), lerp(A[6], B[6], k)), lerp(A[7], B[7], k)
end
local CAM = {
	--  1 crane down over the dusk town toward the mountains
	function(t, u) return L("town", { 0, 27, 58, 0, 19, -40, 46 }, { 0, 21, 47, 0, 16, -40, 44 }, easeInOut(u)) end,
	--  2 low tracking shot backing away from the marching kids
	function(t, u) local z0 = -4 + t * 2.4 return v("town", 0.4, 1.7, z0 + 8.5 - u * 1.2), v("town", 0, 3.4, z0 - 1), 46 end,
	--  3 side tracking shot on the bike
	function(t, u) local z = 14 - t * 5 return v("town", -5.5, 2.6, z - 7.0), v("town", 2.0, 2.3, z - 0.2), 40 end,
	--  4 low two-shot push-in
	function(t, u) return L("town", { 3.0, 2.2, 18.5, 5.0, 3.9, 4, 38 }, { 3.2, 2.3, 16.5, 5.0, 3.9, 4, 36 }, easeOut(u)) end,
	--  5 high wide of the operating room
	function(t, u) return L("OR", { -3.0, 11.5, 12, 1.8, 4.6, -0.6, 40 }, { -2.4, 10.6, 9.4, 1.9, 5.0, -0.6, 38 }, easeOut(u)) end,
	--  6 close-up push on Priya
	function(t, u) return L("OR", { -2.4, 7.0, 6.2, 2.5, 5.7, -0.6, 34 }, { -1.8, 6.8, 5.2, 2.5, 5.8, -0.6, 30 }, u) end,
	--  7 low frontal dolly: mayor above the desk, feet dangling under it
	function(t, u) return L("office", { 0.8, 3.3, 16, 0, 4.6, -2.6, 44 }, { 0.4, 3.4, 12.5, 0, 4.7, -2.6, 42 }, easeInOut(u)) end,
	--  8 gavel close-up
	function(t, u) return L("office", { -7.6, 6.6, 3.4, -2.0, 5.3, -0.8, 40 }, { -6.9, 6.4, 2.8, -2.0, 5.3, -0.8, 38 }, u) end,
	--  9 tilt from the gummy worm up to the price sign
	function(t, u) return L("shop", { -1.2, 5.2, 10, 0, 4.6, 2, 34 }, { 0, 8.4, 9.5, 0, 11.6, -10, 46 }, easeInOut(seg(u, 0.25, 0.85))) end,
	-- 10 low orbit around June on the fire truck
	function(t, u) local a = lerp(0.35, -0.15, easeInOut(u)) return v("town", -1.8 + math.sin(a) * 13, 1.8 + u * 1.2, -3.5 + math.cos(a) * 13), v("town", -1.8, 6.0, -3.5), 46 end,
	-- 11 fire-side angle on the kids
	function(t, u) return L("town", { -21.0, 2.6, -1.4, -17.0, 2.5, 2.0, 46 }, { -20.6, 2.7, -1.0, -17.0, 2.5, 2.0, 42 }, u) end,
	-- 12 doorway push to the sleeping parents
	function(t, u) return L("bed", { 13.0, 8.2, 9.6, 3, 3.6, -6, 46 }, { 7.6, 9.2, 0.6, 3, 3.6, -7.4, 38 }, easeInOut(u)) end,
	-- 13 eaves: icicles drip, snow slides
	function(t, u) return L("town", { 5, 3.2, 26, -7.5, 6.6, 12, 44 }, { 4, 3.4, 24, -7.5, 6.4, 12, 42 }, u) end,
	-- 14 alarm clock insert
	function(t, u) return L("bed", { -1.6, 4.8, -3.0, -3.2, 3.8, -8.2, 40 }, { -2.1, 4.5, -4.4, -3.2, 3.9, -8.2, 38 }, u) end,
	-- 15 three quick cuts of empty beds
	function(t, u)
		local cut = math.min(2, math.floor(t / (2.6 / 3))) local lu = (t % (2.6 / 3)) / (2.6 / 3)
		local A = ({ { 12, 8, 9, 3, 2.5, -4, 42 }, { -6, 9, 8, 3, 2.5, -4, 44 }, { 3, 13, 10, 3, 2, -4, 40 } })[cut + 1]
		local B = ({ { 10, 7.5, 8, 3, 2.5, -4, 40 }, { -4.5, 8.5, 7, 3, 2.5, -4, 42 }, { 3, 12, 8.5, 3, 2, -4, 38 } })[cut + 1]
		return L("bed", A, B, lu)
	end,
	-- 16 high angle as the blanket comes off
	function(t, u) return L("bed", { -4.5, 10.5, 9.5, 4.5, 3.4, -5, 44 }, { -3.6, 9.8, 8.4, 4.5, 3.4, -5, 42 }, u) end,
	-- 17 low dolly along the sunscreen trail to town hall
	function(t, u) return L("town", { 2.4, 1.3, -9, 0, 1.6, -30, 46 }, { 1.8, 2.6, -12.5, 0, 4.4, -45, 46 }, easeInOut(u)) end,
	-- 18 over-the-shoulder as the flashlight finds the button
	function(t, u) return L("base", { 6.5, 6.6, 8.5, -1.5, 5, -9, 46 }, { 5.6, 6.4, 6.6, -0.6, 6.2, -11, 42 }, easeInOut(u)) end,
	-- 19 side angle on June's jump
	function(t, u) return v("base", 5.2, 4.4, -2.6 + u * 0.6), v("base", 0.4, 4.4, -10.4), 50 end,
	-- 20 inside the elevator as the doors open (silhouettes)
	function(t, u) return L("resort", { 0, 4.4, 42.7, 0, 3.8, 30, 50 }, { 0, 5.0, 41.8, 0, 3.4, 10, 50 }, easeInOut(seg(t, 1.0, 3.0))) end,
	-- 21 whip pan: wave pool -> ham
	function(t, u) return L("resort", { 3, 9.5, 27, 0, 1.5, -12, 46 }, { -17, 6.2, 9.5, -24, 5.0, 19, 40 }, easeInOut(seg(u, 0.35, 0.62))) end,
	-- 22 high crane over the floats
	function(t, u) return L("resort", { 26, 30, 34, 0, 0, -10, 50 }, { 18, 17, 25, 0, 1, -10, 48 }, easeOut(u)) end,
	-- 23 Mom close-up
	function(t, u) return L("resort", { -4, 4.0, 11.5, -4, 3.6, 4.5, 34 }, { -4, 4.1, 10.2, -4, 3.75, 4.5, 30 }, u) end,
	-- 24 Dad close-up
	function(t, u) return L("resort", { 8.2, 3.9, 10.6, 4, 3.4, 3.2, 36 }, { 7.4, 3.9, 9.8, 4, 3.5, 3.2, 34 }, u) end,
	-- 25 slow push-in on the narrator (vertigo-ish narrowing FOV)
	function(t, u) return L("resort", { 0.2, 3.85, 9.2, 0, 3.85, 14.5, 32 }, { 0.1, 3.85, 10.6, 0, 3.85, 14.5, 26 }, u) end,
	-- 26 wide on the rocking chair
	function(t, u) return L("living", { 2.4, 7.6, 17, 2, 3.2, -1, 46 }, { 2.3, 6.8, 14.5, 2, 3.4, -1, 44 }, easeOut(u)) end,
	-- 27 crash zoom on Grandma's eyes
	function(t, u) local z = (t < 0.3) and 0 or easeOut(seg(t, 0.3, 0.52)) return L("living", { 5.0, 5.9, 9.5, 2.0, 5.3, -1.6, 42 }, { 3.1, 5.55, 3.6, 1.6, 5.45, -1.6, 28 }, z) end,
	-- 28 slow-mo low hero angle
	function(t, u) local z0 = 12 - t * 1.0 return L("town", { 0.4, 1.3, z0 - 14, 0, 3.6, z0 + 2, 42 }, { 0.2, 1.2, z0 - 12.5, 0, 3.6, z0 + 2, 40 }, u) end,
	-- 29 keypad angle with Grandma
	function(t, u) return L("base", { 14.6, 6.0, -2.6, 11.6, 4.8, -10.2, 50 }, { 14.2, 5.9, -3.6, 11.6, 4.8, -10.2, 46 }, u) end,
	-- 30 high angle on the storm drain
	function(t, u) return L("town", { 1.2, 8.0, 19.5, 5.0, 1.4, 14, 46 }, { 1.6, 7.6, 18.8, 5.0, 1.4, 14, 44 }, u) end,
	-- 31 very low hero angle on the gavel raise
	function(t, u) return L("office", { 3.8, 3.4, 11.5, 1.0, 7.6, 0.4, 46 }, { 3.4, 3.4, 10.2, 1.0, 7.8, 0.4, 44 }, easeOut(u)) end,
	-- 32 high on the pillows, then down as they bolt upright
	function(t, u) return L("bed", { 3, 10.2, 6.5, 3, 3.6, -6.5, 44 }, { 3, 7.2, 7.0, 3, 4.6, -5.5, 42 }, easeInOut(seg(u, 0.3, 0.6))) end,
	-- 33 Dad in the blizzard
	function(t, u) return L("town", { 3.6, 3.7, 29, 2.6, 3.6, 20.5, 40 }, { 3.4, 3.8, 27.5, 2.6, 3.7, 20.5, 38 }, u) end,
	-- 34 over the customer's shoulder at the candy bank
	function(t, u) return L("shop", { -2.6, 7.0, 12.5, 0.4, 5.4, -0.6, 40 }, { -2.2, 6.9, 11.2, 0.4, 5.6, -0.6, 38 }, u) end,
	-- 35 elevator doors close, pull back to "B∞"
	function(t, u) return L("base", { 8, 4.2, -3.5, 8, 4.0, -13.5, 44 }, { 7.4, 5.4, 4.5, 8, 5.4, -12, 50 }, easeInOut(seg(u, 0.5, 1))) end,
	-- 36 Grandma on the flamingo
	function(t, u) return L("resort", { -1.4, 4.8, 15.5, -2, 3.6, 6, 40 }, { -1.5, 4.6, 13.8, -2, 3.7, 6, 38 }, u) end,
}

-- camera shake: { film time (s), strength (studs), duration (s) }
local IMPACTS = {
	{ 15.15, 0.30, 0.30 }, -- gavel slam (shot 8)
	{ 43.75, 0.22, 0.45 }, -- June smacks the button (shot 19)
	{ 44.60, 0.08, 0.30 }, -- elevator DING (shot 20)
	{ 64.30, 0.20, 0.35 }, -- Grandma's eyes snap open (shot 27)
	{ 69.95, 0.10, 0.40 }, -- crowbar pries the keypad (shot 29)
	{ 76.80, 0.14, 0.25 }, -- parents bolt upright (shot 32)
	{ 83.65, 0.12, 0.30 }, -- elevator doors thunk shut (shot 35)
}
local RUMBLES = { -- continuous small shake windows
	{ 30.6, 32.6, 0.035 }, -- alarm clock ringing (shot 14)
	{ 69.9, 71.9, 0.015 }, -- sparks / prying (shot 29)
	{ 78.4, 80.2, 0.02 },  -- blizzard (shot 33)
}
local function shakeAt(T)
	local amt = 0
	for _, i in ipairs(IMPACTS) do local k = (T - i[1]) / i[3] if k >= 0 and k < 1 then amt = amt + i[2] * (1 - k) ^ 2 end end
	for _, r in ipairs(RUMBLES) do if T >= r[1] and T < r[2] then amt = amt + r[3] end end
	if amt <= 0 then return CFrame.new() end
	return CFrame.new(math.noise(T * 23, 1) * amt, math.noise(T * 19, 2) * amt, 0) * CFrame.Angles(0, 0, math.noise(T * 17, 3) * amt * 0.06)
end

-------------------------------------------------------------------------------- UI: pre-roll, captions, end card
pcall(function() StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.All, false) end)
local gui = Instance.new("ScreenGui") gui.Name = "WinterSleepUI" gui.IgnoreGuiInset = true gui.ResetOnSpawn = false gui.DisplayOrder = 10
gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
local black = Instance.new("Frame") black.Size = UDim2.fromScale(1, 1) black.BackgroundColor3 = Color3.new(0, 0, 0) black.BorderSizePixel = 0 black.ZIndex = 50 black.Parent = gui
local flash = Instance.new("Frame") flash.Size = UDim2.fromScale(1, 1) flash.BackgroundColor3 = Color3.new(1, 1, 1) flash.BackgroundTransparency = 1 flash.BorderSizePixel = 0 flash.ZIndex = 40 flash.Parent = gui

local cap = Instance.new("TextLabel") cap.AnchorPoint = Vector2.new(0.5, 0.5) cap.Position = UDim2.fromScale(0.5, 0.71) cap.Size = UDim2.fromScale(0.9, 0.09)
cap.BackgroundTransparency = 1 cap.Font = Enum.Font.LuckiestGuy cap.TextScaled = true cap.RichText = true cap.TextColor3 = Color3.new(1, 1, 1) cap.ZIndex = 20 cap.Parent = gui
local capStroke = Instance.new("UIStroke") capStroke.Thickness = 5 capStroke.Color = Color3.fromHex("#141018") capStroke.Parent = cap
local capScale = Instance.new("UIScale") capScale.Parent = cap
local tag = Instance.new("TextLabel") tag.AnchorPoint = Vector2.new(0.5, 0.5) tag.Position = UDim2.fromScale(0.5, 0.645) tag.Size = UDim2.fromScale(0.22, 0.035)
tag.Font = Enum.Font.FredokaOne tag.TextScaled = true tag.TextColor3 = Color3.fromHex("#141018") tag.ZIndex = 21 tag.Visible = false tag.Parent = gui
local tagCorner = Instance.new("UICorner") tagCorner.CornerRadius = UDim.new(1, 0) tagCorner.Parent = tag
local tagStroke = Instance.new("UIStroke") tagStroke.Thickness = 3 tagStroke.Color = Color3.fromHex("#141018") tagStroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border tagStroke.Parent = tag

local card = Instance.new("Frame") card.Size = UDim2.fromScale(1, 1) card.BackgroundColor3 = Color3.fromHex("#0d1b2a") card.BorderSizePixel = 0 card.ZIndex = 30 card.Visible = false card.Parent = gui
local function cardText(text, y, h, color, font)
	local t = Instance.new("TextLabel") t.AnchorPoint = Vector2.new(0.5, 0.5) t.Position = UDim2.fromScale(0.5, y) t.Size = UDim2.fromScale(0.8, h) t.BackgroundTransparency = 1
	t.Text = text t.TextScaled = true t.Font = font or Enum.Font.LuckiestGuy t.TextColor3 = Color3.fromHex(color) t.ZIndex = 31 t.Parent = card
	local s = Instance.new("UIStroke") s.Thickness = 6 s.Color = Color3.fromHex("#141018") s.Parent = t
	return t
end
cardText("IN MY TOWN  ·  #4", 0.36, 0.035, "#9ad1ff", Enum.Font.FredokaOne)
cardText("WINTER", 0.45, 0.1, "#ffffff") cardText("SLEEP", 0.55, 0.1, "#ffd23f")
local cardScale = Instance.new("UIScale") cardScale.Parent = card

-- word chunks (1-2 words) timed across each line
local STARTS, acc = {}, 0
for i = 1, #DUR do STARTS[i] = acc acc = acc + DUR[i] end
local TOTAL = acc + END_CARD
local CHUNKS = {}
for i, l in ipairs(LINES) do
	local toks = {}
	for w in string.gmatch(l[1], "%S+") do table.insert(toks, { w = (w:gsub("%*", "")), hl = w:find("%*") ~= nil }) end
	local chunks, cur = {}, {}
	for k, tk in ipairs(toks) do
		table.insert(cur, tk)
		local len = 0 for _, c in ipairs(cur) do len = len + #c.w + 1 end
		local nxt = toks[k + 1]
		if tk.w:match("[%.,!%?:\"]$") or #cur >= 2 or (nxt and len + #nxt.w > 12) then table.insert(chunks, cur) cur = {} end
	end
	if #cur > 0 then table.insert(chunks, cur) end
	local t0, t1 = STARTS[i] + 0.05, STARTS[i] + DUR[i] - 0.1
	local wts, tot = {}, 0
	for k, c in ipairs(chunks) do local w = 0 for _, x in ipairs(c) do w = w + #x.w + 2 end if c[#c].w:match("[%.,!%?:\"]$") then w = w + 4 end wts[k] = w tot = tot + w end
	local a = t0
	CHUNKS[i] = {}
	for k, c in ipairs(chunks) do
		local d = (t1 - t0) * wts[k] / tot
		local parts = {}
		for _, x in ipairs(c) do
			local word = string.upper(x.w):gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;")
			local base = l[2] and SPK[l[2]] or "#ffffff"
			table.insert(parts, string.format('<font color="%s">%s</font>', x.hl and "#ffd23f" or base, word))
		end
		table.insert(CHUNKS[i], { a = a, b = a + d, text = table.concat(parts, " ") })
		a = a + d
	end
end

-------------------------------------------------------------------------------- drive the camera
local camera = workspace.CurrentCamera
local start = ReplicatedStorage:GetAttribute("WS_Start")
while not start do ReplicatedStorage:GetAttributeChangedSignal("WS_Start"):Wait() start = ReplicatedStorage:GetAttribute("WS_Start") end
camera.CameraType = Enum.CameraType.Scriptable

local lastShot = 1
RunService:BindToRenderStep("WinterSleepCamera", Enum.RenderPriority.Camera.Value + 1, function()
	local T = workspace:GetServerTimeNow() - start
	camera.CameraType = Enum.CameraType.Scriptable
	-- pre-roll: pure black for 3 s, then fade in over 0.35 s
	if T < 0 then black.BackgroundTransparency = 0 cap.Text = "" tag.Visible = false camera.CFrame = CFrame.lookAt(Vector3.new(0, 27, 58), Vector3.new(0, 19, -40)) return end
	black.BackgroundTransparency = clamp(T / 0.35)
	if T >= acc then -- end card, then fade out
		card.Visible = true cap.Text = "" tag.Visible = false
		cardScale.Scale = lerp(0.8, 1, backOut(clamp((T - acc) / 0.35)))
		black.BackgroundTransparency = clamp((TOTAL - T) / 0.35)
		return
	end
	card.Visible = false
	local i = lastShot
	while i < #DUR and T >= STARTS[i] + DUR[i] do i = i + 1 end
	while i > 1 and T < STARTS[i] do i = i - 1 end
	lastShot = i
	local t = T - STARTS[i]
	local pos, target, fov = CAM[i](t, t / DUR[i])
	camera.FieldOfView = fov
	camera.CFrame = CFrame.lookAt(pos, target) * shakeAt(T)
	-- white flashes: gavel slam, elevator doors, hourglass-bright resort reveal, gavel raise
	local fl = 0
	if i == 8 and t > 0.55 then fl = math.max(0, 0.35 - (t - 0.55) * 2) end
	if i == 20 then local o = easeInOut(seg(t, 0.45, 1.35)) if o > 0 and o < 1 then fl = math.sin(o * math.pi) * 0.55 end end
	if i == 31 and t > 0.45 and t < 0.7 then fl = (0.7 - t) * 1.2 end
	flash.BackgroundTransparency = 1 - fl
	-- captions
	if CAPTIONS then
		local ch
		for _, c in ipairs(CHUNKS[i]) do if T >= c.a and T < c.b then ch = c break end end
		if not ch and T >= CHUNKS[i][#CHUNKS[i]].a then ch = CHUNKS[i][#CHUNKS[i]] end
		if ch then
			if cap.Text ~= ch.text then cap.Text = ch.text cap.Rotation = (hash(math.floor(ch.a * 100)) - 0.5) * 2.4 end
			capScale.Scale = lerp(0.72, 1, backOut(clamp((T - ch.a) / 0.14)))
		else cap.Text = "" end
		local who = LINES[i][2]
		tag.Visible = who ~= nil
		if who then tag.Text = who tag.BackgroundColor3 = Color3.fromHex(SPK[who]) end
	else cap.Text = "" tag.Visible = false end
end)
