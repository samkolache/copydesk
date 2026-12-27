export function count(amount: number, one: string, many: string) {
    return `${amount} ${amount === 1 ? one : many}`;
}
