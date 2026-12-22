export function countLabel(count, singular, plural = `${singular}s`) {
    return `${count.toLocaleString('en-AU')} ${count === 1 ? singular : plural}`;
}
