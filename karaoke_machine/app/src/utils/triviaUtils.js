export async function fetchTriviaQuestion() {
	const res = await fetch ('https://opentdb.com/api.php?amount=1&category=12&type=multiple&encode=url3986');
    if (res.status === 200) {
        const data = await res.json();
        return data?.results[0];
    }
    return undefined;
}

export function generateRandomIntArray(length) {
    // Create an array of the desired length
    const arr = Array.from({ length }, (_, i) => i);
  
    // Shuffle the array using Fisher-Yates (Knuth) shuffle algorithm
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]]; // Swap elements
    }
  
    return arr;
}