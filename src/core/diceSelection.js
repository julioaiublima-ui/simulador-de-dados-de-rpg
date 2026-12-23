export function selectDieType(counts, currentKey, nextKey, maxTotal = 24) {
  const nextCounts = { ...counts }
  if (currentKey === nextKey || nextCounts[nextKey] > 0) return nextCounts

  const sourceKey = nextCounts[currentKey] > 0
    ? currentKey
    : Object.keys(nextCounts).find((key) => key !== nextKey && nextCounts[key] > 0)

  if (sourceKey) {
    nextCounts[sourceKey] -= 1
    nextCounts[nextKey] += 1
  } else if (Object.values(nextCounts).reduce((total, count) => total + count, 0) < maxTotal) {
    nextCounts[nextKey] = 1
  }

  return nextCounts
}
