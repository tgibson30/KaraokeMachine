
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import GlobalVariablesContext from '../../contexts/GlobalVariablesContext';
import ServerContext from '../../contexts/ServerContext';
import { decodeTriviaQuestion } from '../../../../shared/miscUtils';

export default function MusicTriviaType1() {
    const [config] = useContext(GlobalVariablesContext);
    const [server] = useContext(ServerContext);
    const [answers, setAnswers] = useState();
    const [answerSubmitted, setAnswerSubmitted] = useState(-1);
    const [lastResponseCheckComplete, setLastResponseCheckComplete] = useState(false);
    const [rerenderKey, triggerRerender] = useState(0);

    const triviaQuestionId = useRef();
    const canSubmitAnswer = useRef(true);

    useEffect(() => {
        const sceneParams = JSON.parse(server.currentScene.params);
        triviaQuestionId.current = sceneParams.triviaQuestionId;
        canSubmitAnswer.current = !sceneParams.locked;

        const decodedQuestion = decodeTriviaQuestion(sceneParams.triviaQuestion);
        const correctAnswer = decodedQuestion.correct_answer;
        const incorrectAnswers = decodedQuestion.incorrect_answers;

        setAnswers({
            A: {
                text: sceneParams.answerOrder[0]===0?correctAnswer:incorrectAnswers[sceneParams.answerOrder[0]-1],
                responseCode: sceneParams.answerOrder[0]
            },
            B: {
                text: sceneParams.answerOrder[1]===0?correctAnswer:incorrectAnswers[sceneParams.answerOrder[1]-1],
                responseCode: sceneParams.answerOrder[1]
            },
            C: {
                text: sceneParams.answerOrder[2]===0?correctAnswer:incorrectAnswers[sceneParams.answerOrder[2]-1],
                responseCode: sceneParams.answerOrder[2]
            },
            D: {
                text: sceneParams.answerOrder[3]===0?correctAnswer:incorrectAnswers[sceneParams.answerOrder[3]-1],
                responseCode: sceneParams.answerOrder[3]
            }
        })

        // get the last response to the trivia question the user had submitted if there was one
        // if the callback returns null, then there was no user response and open up the form
        server.getUserTriviaResponse(triviaQuestionId.current)
        .then((lastResponseCode) => {
            if (lastResponseCode) {
                setAnswerSubmitted(lastResponseCode);
                canSubmitAnswer.current = false;
                triggerRerender(key => key + 1);
            }
            setLastResponseCheckComplete(true);
        })
    },[]);

    function handleResponseSubmission(responseCode) {
        if (canSubmitAnswer.current) {
            setAnswerSubmitted(responseCode);
            console.log("handleResponseSubmission")
            server.sendRequest("SubmitTriviaResponse", {triviaQuestionId: triviaQuestionId.current, responseCode: responseCode});
            canSubmitAnswer.current = false;
            triggerRerender(key => key + 1);
        }
    }
    
    const parentStyle = {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '90vh',
        width: '100%'
    }
    
    const containerStyle = {
        width: '80%',
        maxWidth: '400px',
        padding: 3,
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'center'
    }

    const columnStyle = {
        display: 'flex',
        flexDirection: 'column',
    }

    const defaultButtonStyle = {
        background: '#222222',
        borderColor: 'grey',
        margin: 5,
        width: 150,
        height: 200
    }

    const selectedButtonStyle = {
        background: 'grey',
        borderColor: 'grey',
        color: '#222222',
        margin: 5,
        width: 150,
        height: 200
    }

    return <>
        <div style={parentStyle} key={rerenderKey}>
            <div style={containerStyle}>
                {answers?
                <>
                    <div style={columnStyle}>
                        <Button className="btn-primary" size="lg" style={answerSubmitted===answers.A.responseCode?selectedButtonStyle:defaultButtonStyle} onClick={() => {handleResponseSubmission(answers.A.responseCode)}} disabled={!canSubmitAnswer.current || !lastResponseCheckComplete}>{answers.A.text}</Button>
                        <Button className="btn-primary" size="lg" style={answerSubmitted===answers.C.responseCode?selectedButtonStyle:defaultButtonStyle} onClick={() => {handleResponseSubmission(answers.C.responseCode)}} disabled={!canSubmitAnswer.current || !lastResponseCheckComplete}>{answers.C.text}</Button>
                    </div>
                    <div style={columnStyle}>
                        <Button className="btn-primary" size="lg" style={answerSubmitted===answers.B.responseCode?selectedButtonStyle:defaultButtonStyle} onClick={() => {handleResponseSubmission(answers.B.responseCode)}} disabled={!canSubmitAnswer.current || !lastResponseCheckComplete}>{answers.B.text}</Button>
                        <Button className="btn-primary" size="lg" style={answerSubmitted===answers.D.responseCode?selectedButtonStyle:defaultButtonStyle} onClick={() => {handleResponseSubmission(answers.D.responseCode)}} disabled={!canSubmitAnswer.current || !lastResponseCheckComplete}>{answers.D.text}</Button>  
                    </div>
                </>
                :<></>
                }
            </div>
        </div>
    </>
}