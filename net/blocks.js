export function blocks(numbers) { const all = []; for (let i = 0; i < numbers.length; i += 1 + numbers[i]) all.push(numbers.subarray(i + 1, i + 1 + numbers[i])); return all; }
