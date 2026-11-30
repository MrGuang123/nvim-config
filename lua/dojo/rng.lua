local M = {}
local methods = {}
local modulus = 4294967296

function M.seed()
	return tonumber(vim.uv.hrtime() % modulus)
end

function M.new(seed)
	assert(
		type(seed) == "number" and seed == math.floor(seed) and math.abs(seed) <= 9007199254740991,
		"种子必须是可精确表示的整数"
	)
	local state = bit.tobit(seed)
	return setmetatable({ state = state ~= 0 and state or 1831565813 }, { __index = methods })
end

function methods:int(low, high)
	local n = self.state
	n = bit.bxor(n, bit.lshift(n, 13))
	n = bit.bxor(n, bit.rshift(n, 17))
	n = bit.bxor(n, bit.lshift(n, 5))
	self.state = n
	return low + (n % modulus) % (high - low + 1)
end

function methods:pick(items)
	return items[self:int(1, #items)]
end

function methods:shuffle(items)
	local copy = vim.list_slice(items)
	for i = #copy, 2, -1 do
		local j = self:int(1, i)
		copy[i], copy[j] = copy[j], copy[i]
	end
	return copy
end

function methods:sample(items, count)
	return vim.list_slice(self:shuffle(items), 1, math.min(count, #items))
end

return M
