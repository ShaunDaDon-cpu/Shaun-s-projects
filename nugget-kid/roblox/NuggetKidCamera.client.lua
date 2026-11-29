--[[
	NUGGET KID — Camera (LocalScript)
	Put this LocalScript in StarterPlayer > StarterPlayerScripts. Needs NuggetKidDirector (server Script).

	Reads the shot list the director publishes in ReplicatedStorage.NuggetKid, tells the server it is
	ready, shows a 3 second black pre-roll, then drives the camera shot-by-shot in lock-step with the
	server clock (workspace:GetServerTimeNow): eased moves, hard cuts, orbits, roll, FOV pushes,
	camera shake on impacts, white flashes, word-by-word captions with speaker tags, and the end card.

	Recording tip: Test > Device emulator, add a custom 1080x1920 device, then record the Play session.
--]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local StarterGui = game:GetService("StarterGui")

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

------------------------------------------------------------------------------------------------
-- UI: black pre-roll, captions, speaker tag, flash, end card
------------------------------------------------------------------------------------------------
pcall(function() StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.All, false) end)

local gui = Instance.new("ScreenGui")
gui.Name = "NuggetKidFilm"; gui.IgnoreGuiInset = true; gui.ResetOnSpawn = false; gui.DisplayOrder = 10
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = player:WaitForChild("PlayerGui")

local function frame(props)
	local f = Instance.new("Frame"); f.BorderSizePixel = 0
	for k, v in pairs(props) do f[k] = v end
	return f
end

local tag = frame({ AnchorPoint = Vector2.new(.5, 1), Position = UDim2.fromScale(.5, .615), Size = UDim2.fromScale(.42, .03), Visible = false, ZIndex = 5, Parent = gui })
do
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(.5, 0); c.Parent = tag
	local s = Instance.new("UIStroke"); s.Thickness = 3; s.Color = Color3.fromRGB(17, 17, 17); s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border; s.Parent = tag
	local sz = Instance.new("UISizeConstraint"); sz.MinSize = Vector2.new(120, 0); sz.Parent = tag
end
local tagText = Instance.new("TextLabel")
tagText.Size = UDim2.fromScale(1, 1); tagText.BackgroundTransparency = 1; tagText.Font = Enum.Font.LuckiestGuy
tagText.TextScaled = true; tagText.TextColor3 = Color3.new(1, 1, 1); tagText.ZIndex = 6; tagText.Parent = tag
local TAGC = { ["KID AT SCHOOL"] = Color3.fromRGB(59, 111, 224), MAYOR = Color3.fromRGB(36, 36, 44), EVERYONE = Color3.fromRGB(228, 87, 46),
	MOM = Color3.fromRGB(142, 79, 209), DAD = Color3.fromRGB(47, 158, 91), GRANDMA = Color3.fromRGB(232, 120, 159), ["LITTLE SISTER"] = Color3.fromRGB(255, 111, 181) }

local capBox = frame({ AnchorPoint = Vector2.new(.5, 0), Position = UDim2.fromScale(.5, .62), Size = UDim2.fromScale(.9, .16), BackgroundTransparency = 1, ZIndex = 5, Parent = gui })
local layout = Instance.new("UIListLayout")
layout.FillDirection = Enum.FillDirection.Horizontal; layout.Wraps = true
layout.HorizontalAlignment = Enum.HorizontalAlignment.Center; layout.VerticalAlignment = Enum.VerticalAlignment.Top
layout.Padding = UDim.new(0, 8); layout.SortOrder = Enum.SortOrder.LayoutOrder; layout.Parent = capBox

local flash = frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 1, ZIndex = 20, Parent = gui })
local black = frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), ZIndex = 50, Parent = gui })

local endCard = frame({ Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), Visible = false, ZIndex = 30, Parent = gui })
do
	local g = Instance.new("UIGradient"); g.Rotation = 90
	g.Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.fromRGB(255, 210, 63)), ColorSequenceKeypoint.new(.55, Color3.fromRGB(255, 159, 28)), ColorSequenceKeypoint.new(1, Color3.fromRGB(228, 87, 46)) })
	g.Parent = endCard
end
local endNug = frame({ AnchorPoint = Vector2.new(.5, .5), Position = UDim2.fromScale(.5, .3), Size = UDim2.fromScale(.28, .1), BackgroundColor3 = Color3.fromRGB(226, 155, 56), ZIndex = 31, Parent = endCard })
do
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(.5, 0); c.Parent = endNug
	local s = Instance.new("UIStroke"); s.Thickness = 8; s.Color = Color3.fromRGB(58, 29, 0); s.Parent = endNug
	local a = Instance.new("UIAspectRatioConstraint"); a.AspectRatio = 1.3; a.Parent = endNug
end
local endTitle = Instance.new("TextLabel")
endTitle.AnchorPoint = Vector2.new(.5, .5); endTitle.Position = UDim2.fromScale(.5, .47); endTitle.Size = UDim2.fromScale(.9, .2)
endTitle.BackgroundTransparency = 1; endTitle.Font = Enum.Font.LuckiestGuy; endTitle.Text = "NUGGET\nKID"; endTitle.TextScaled = true
endTitle.TextColor3 = Color3.new(1, 1, 1); endTitle.ZIndex = 31; endTitle.Parent = endCard
do local s = Instance.new("UIStroke"); s.Thickness = 8; s.Color = Color3.fromRGB(58, 29, 0); s.Parent = endTitle end
local endSub = endTitle:Clone(); endSub.Text = "NOW SERVING. NO SAUCE."; endSub.Position = UDim2.fromScale(.5, .62); endSub.Size = UDim2.fromScale(.8, .04)
endSub.TextColor3 = Color3.fromRGB(58, 29, 0); endSub:FindFirstChildOfClass("UIStroke"):Destroy(); endSub.Parent = endCard

------------------------------------------------------------------------------------------------
-- wait for the director
------------------------------------------------------------------------------------------------
local shared = ReplicatedStorage:WaitForChild("NuggetKid")
local timelineValue = shared:WaitForChild("Timeline")
local startValue = shared:WaitForChild("StartTime")
local ready = shared:WaitForChild("ClientReady")
local data = HttpService:JSONDecode(timelineValue.Value)
local SHOTS, IMPACTS, FLASHES = data.shots, data.impacts, data.flashes

camera.CameraType = Enum.CameraType.Scriptable
ready:FireServer()
while startValue.Value <= 0 do startValue.Changed:Wait() end
local START = startValue.Value

local music
if data.soundtrack and data.soundtrack ~= 0 then
	music = Instance.new("Sound"); music.SoundId = "rbxassetid://" .. tostring(data.soundtrack); music.Volume = .8; music.Parent = gui
end

------------------------------------------------------------------------------------------------
-- math
------------------------------------------------------------------------------------------------
local function clamp(x, a, b) a = a or 0; b = b or 1; return math.min(b, math.max(a, x)) end
local function lerp(a, b, t) return a + (b - a) * t end
local function ease(t) t = clamp(t); return t < .5 and 4 * t * t * t or 1 - ((-2 * t + 2) ^ 3) / 2 end
local function back(t) t = clamp(t); local c = 2.2; return 1 + (c + 1) * (t - 1) ^ 3 + c * (t - 1) ^ 2 end

-- camera keys: { t, px,py,pz, lx,ly,lz, fov, roll } ; two keys with the same t = hard cut
local function camAt(cam, t, d)
	if cam.orbit then
		local o = cam.orbit -- { cx, cz, r, a0, a1, y0, y1, lx, ly, lz, fov }
		local k = ease(t / d)
		local a = lerp(o[4], o[5], k)
		local pos = Vector3.new(o[1] + math.sin(a) * o[3], lerp(o[6], o[7], k), o[2] + math.cos(a) * o[3])
		return pos, Vector3.new(o[8], o[9], o[10]), o[11], 0
	end
	local keys = cam.keys
	local a, b = keys[1], keys[#keys]
	if t <= a[1] then b = a else
		for i = 1, #keys - 1 do
			local k0, k1 = keys[i], keys[i + 1]
			if t >= k0[1] and t < k1[1] then a, b = k0, k1; break end
			if t >= k1[1] then a, b = k1, k1 end
		end
	end
	local k = 0
	if b[1] > a[1] then k = (t - a[1]) / (b[1] - a[1]); if not cam.lin then k = ease(k) end end
	local function L(i) return lerp(a[i], b[i], k) end
	return Vector3.new(L(2), L(3), L(4)), Vector3.new(L(5), L(6), L(7)), L(8), L(9)
end

local function shakeAt(time)
	local amt = 0
	for _, im in ipairs(IMPACTS) do
		local dt = time - im[1]
		if dt >= 0 and dt < im[3] then amt += im[2] * (1 - dt / im[3]) end
	end
	return amt
end

------------------------------------------------------------------------------------------------
-- captions (word-by-word pop, current word in yellow, hot words stay yellow)
------------------------------------------------------------------------------------------------
local YELLOW, WHITE = Color3.fromRGB(255, 210, 63), Color3.new(1, 1, 1)
local capShot, capWords, capTimes = nil, {}, {}
local function buildCaption(shot)
	for _, w in ipairs(capWords) do w.label:Destroy() end
	capWords, capTimes = {}, {}
	if not shot.text then return end
	local words = string.split(shot.text, " ")
	local n = #words
	local per = shot.rate or math.min(.36, (shot.d * .72) / n)
	local acc = .05
	for i, w in ipairs(words) do
		capTimes[i] = acc
		acc += per * (w:match("[%.,!%?]$") and 1.6 or 1)
	end
	local sc = math.min(1, (shot.d * .8) / acc)
	for i = 1, n do capTimes[i] *= sc end
	local px = math.floor(camera.ViewportSize.Y * (n > 9 and .044 or .05))
	local hot = {}
	for _, h in ipairs(shot.hot or {}) do hot[h] = true end
	for i, w in ipairs(words) do
		local l = Instance.new("TextLabel")
		l.BackgroundTransparency = 1; l.Font = Enum.Font.LuckiestGuy; l.Text = string.upper(w); l.TextSize = px
		l.AutomaticSize = Enum.AutomaticSize.XY; l.Size = UDim2.fromOffset(0, 0); l.TextColor3 = WHITE; l.LayoutOrder = i; l.Visible = false; l.ZIndex = 6
		local s = Instance.new("UIStroke"); s.Thickness = math.max(3, px * .12); s.Color = Color3.fromRGB(17, 17, 17); s.LineJoinMode = Enum.LineJoinMode.Round; s.Parent = l
		local u = Instance.new("UIScale"); u.Parent = l
		l.Parent = capBox
		local key = string.upper(w):gsub("[^%w'%-]", "")
		capWords[i] = { label = l, scale = u, hot = hot[key] == true }
	end
end
local function updateCaption(shot, lt)
	if capShot ~= shot then capShot = shot; buildCaption(shot) end
	local n = #capWords
	for i, w in ipairs(capWords) do
		local wt = lt - capTimes[i]
		if wt < 0 then w.label.Visible = false else
			w.label.Visible = true
			w.scale.Scale = wt < .14 and (.6 + .5 * back(wt / .14)) or 1
			local current = (i == n and wt < .6) or (i < n and lt < capTimes[i + 1])
			w.label.TextColor3 = (current or w.hot) and YELLOW or WHITE
		end
	end
	if shot.who then
		tag.Visible = true; tagText.Text = shot.who; tag.BackgroundColor3 = TAGC[shot.who] or Color3.fromRGB(51, 51, 51)
	else tag.Visible = false end
end

------------------------------------------------------------------------------------------------
-- main loop
------------------------------------------------------------------------------------------------
local musicStarted = false
RunService:BindToRenderStep("NuggetKidCamera", Enum.RenderPriority.Camera.Value + 1, function()
	camera.CameraType = Enum.CameraType.Scriptable
	local time = workspace:GetServerTimeNow() - START
	if time < 0 then black.BackgroundTransparency = 0; return end -- 3 s black pre-roll
	black.BackgroundTransparency = clamp(time / .25) -- quick fade up from black
	if music and not musicStarted then musicStarted = true; music.TimePosition = time; music:Play() end

	local shot = SHOTS[#SHOTS]
	for _, s in ipairs(SHOTS) do if time >= s.t0 and time < s.t0 + s.d then shot = s; break end end
	local lt = time - shot.t0

	if shot.endcard then
		endCard.Visible = true; capBox.Visible = false; tag.Visible = false
		local k = back(clamp(lt / .35)); endNug.Size = UDim2.fromScale(.28 * k, .1 * k); endNug.Rotation = math.sin(lt * 3) * 6
		if lt > shot.d - .4 then black.BackgroundTransparency = clamp((shot.d - lt) / .4) end -- fade out
		return
	end
	endCard.Visible = false; capBox.Visible = true
	updateCaption(shot, lt)

	-- camera
	local pos, look, fov, roll = camAt(shot.cam, lt, shot.d)
	local amt = shakeAt(time)
	if amt > 0 then
		local n = function(s) return math.noise(time * 18, s) * 2 end
		pos += Vector3.new(n(1.3), n(7.1), n(3.7)) * amt
		roll += n(9.9) * amt * .03
	end
	camera.FieldOfView = fov
	camera.CFrame = CFrame.lookAt(pos, look) * CFrame.Angles(0, 0, roll)

	-- flashes
	local fa = 0
	for _, f in ipairs(FLASHES) do local dt = time - f[1]; if dt >= 0 and dt < f[3] then fa = math.max(fa, f[2] * (1 - dt / f[3])) end end
	flash.BackgroundTransparency = 1 - fa
end)
