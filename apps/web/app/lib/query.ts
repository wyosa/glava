// queryText is a word of the address. It may be missing, empty or there twice, and then it says nothing.
export const queryText = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)
