export function decodeTriviaQuestion(questionObj) {
    return {
        question: decodeURIComponent(questionObj.question),
        correct_answer: decodeURIComponent(questionObj.correct_answer),
        incorrect_answers: [
            decodeURIComponent(questionObj.incorrect_answers[0]),
            decodeURIComponent(questionObj.incorrect_answers[1]),
            decodeURIComponent(questionObj.incorrect_answers[2])
        ]
    }
}