import config from "../../shared/client_config.json" with { type: 'json' };
import { breakUpLine } from "../../shared/lyricsUtils.js";
import { decodeTriviaQuestion } from "../../shared/miscUtils.js";
import { DEBUG_MODE, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { ScoreScreen } from "../overlays/ScoreScreen.js";
import { getTrackInfo } from "../utilites/SpotifyPlayer.js";
import { generateUserIcons } from "../utilites/UserIcon.js";

//TODO: Add more styling, implement trivia score board

export class MusicTriviaType1_Scene {
    constructor(params) {
        this.sceneType = "music_trivia_type1";
        this.ctx = params.ctx;

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 3000;
        this.ready = false;

        this.triviaQuestionId = params.triviaQuestionId;
        this.questionFont = "6rem " + this.font;
        this.decodedQuestion = decodeTriviaQuestion(params.triviaQuestion);
        this.question = breakUpLine(this.decodedQuestion.question, this.ctx, this.questionFont, 75);
        this.correctAnswer = this.decodedQuestion.correct_answer;
        this.incorrectAnswers = this.decodedQuestion.incorrect_answers;
        this.answerOrder = params.answerOrder;
        this.showAnswer = false;
        this.responsesReady = false;
        this.userResponses = [];

        this.answerFont = "4rem " + this.font;
        this.answerA = {
            structuredText: breakUpLine(params.answerOrder[0]===0?this.correctAnswer:this.incorrectAnswers[params.answerOrder[0]-1], this.ctx, this.answerFont, 10, {maxWidth: 800}),
            responseCode: params.answerOrder[0],
            correct: params.answerOrder[0]===0
        };
        this.answerB = {
            structuredText: breakUpLine(params.answerOrder[1]===0?this.correctAnswer:this.incorrectAnswers[params.answerOrder[1]-1], this.ctx, this.answerFont, 10, {maxWidth: 800}),
            responseCode: params.answerOrder[1],
            correct: params.answerOrder[1]===0
        };
        this.answerC = {
            structuredText: breakUpLine(params.answerOrder[2]===0?this.correctAnswer:this.incorrectAnswers[params.answerOrder[2]-1], this.ctx, this.answerFont, 10, {maxWidth: 800}),
            responseCode: params.answerOrder[2],
            correct: params.answerOrder[2]===0
        };
        this.answerD = {
            structuredText: breakUpLine(params.answerOrder[3]===0?this.correctAnswer:this.incorrectAnswers[params.answerOrder[3]-1], this.ctx, this.answerFont, 10, {maxWidth: 800}),
            responseCode: params.answerOrder[3],
            correct: params.answerOrder[3]===0
        };

        this.trackId = params.trackId;
        this.trackInfo = undefined;
        this.responseSubmissionDuration = 10000;
        this.timer = this.responseSubmissionDuration;
        this.timerVisible = false;
        this.timerYOffeset = 20;
        this.delayTimer = 2000;
        this.endSceneTimer = 3000;

        this.answerRevealAnimationPhase = 0;
        this.openingAnimationPhase = 0;
        this.answerAnimationPhase = 0;
        this.userResponseRevealAnimationPhase = 0;
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        this.userIcons = generateUserIcons(this.ctx, USERLIST, 25, this.font);
        console.log(this.userIcons);
        this.showUserScorePhase = 0;
        this.scoreScreen;
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timestamp, timedelta);
            return;
        }

        if (this.opacity < 1 && this.fadein) this.opacity += timedelta/1000;
        else if (this.fadein) {
            this.fadein = false;
        } else if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/3000, 0);
        }

        if (this.openingAnimationPhase < 1 && this.opacity >= 1) this.openingAnimationPhase += timedelta/2500;
        if (this.openingAnimationPhase >= 1 && this.answerAnimationPhase < 1) this.answerAnimationPhase += timedelta/1000;
        if (this.timerVisible && this.timer > 0) this.timer -= timedelta;
        if (this.timer <= 0 && !this.showAnswer) {
            SERVER.lockTriviaQuestion(this.triviaQuestionId)
            .then((res) => {
                if (DEBUG_MODE) console.log("Trivia quesiton locked. Question ID: ", this.triviaQuestionId);

                SERVER.requestAllTriviaQuestionResponses(this.triviaQuestionId)
                .then((res) => {
                    this.userResponses = res;
                    console.log("Responses received:",this.userResponses);

                    SERVER.requestAllTriviaScores()
                    .then((res) => {
                        console.log("Scores received:",res);
                        this.scoreScreen = new ScoreScreen(this.ctx, this.userResponses, res);
                        this.responsesReady = true;
                    })
                })
            })
            this.showAnswer = true;
        }
        if (this.answerRevealAnimationPhase < 1 && this.showAnswer && this.responsesReady) this.answerRevealAnimationPhase += timedelta/250;
        if (this.answerRevealAnimationPhase >= 1 && this.userResponseRevealAnimationPhase < 1) this.userResponseRevealAnimationPhase += timedelta/1000;
        if (this.userResponseRevealAnimationPhase >= 1 && this.delayTimer > 0) this.delayTimer -= timedelta;
        if (this.delayTimer <= 0 && this.showUserScorePhase < 1) this.showUserScorePhase += timedelta/500;
        if (this.showUserScorePhase >= 1) this.endSceneTimer -= timedelta;

        this.drawScreen(this.opacity, timedelta);

        if ((this.endSceneTimer <= 0 || SKIP_SCENE) && !this.finalizeScene) {
            AUDIO_MANAGER.setTrack(null, "SILENCE", {fadeTime:5000});
            this.finalizeScene = true;
        } else if (this.finalizeScene && this.opacity <= 0 && AUDIO_MANAGER.transitionComplete) {
            this.sceneComplete = true;
            SKIP_SCENE = false;
        }
    }

    async setupScene(timestamp, timedelta) {
        const ctx = this.ctx;

        if (!this.trackInfo) {
            const trackResp = await getTrackInfo(this.trackId);
            this.trackInfo = {
                id: this.trackId,
                title: trackResp.name,
                artist: trackResp.artists[0].name,
                albumArt: new Image(),
                duration: trackResp.duration_ms
            };
            this.trackInfo.albumArt.src = trackResp.album.images[0].url;
            const startPos = Math.floor(this.trackInfo.duration*0.25);
            if (!await AUDIO_MANAGER.isPlaying()) AUDIO_MANAGER.setTrack(this.trackId, "WEB_PLAYER", {startPos: startPos, fadeTime:6000})
        }

        if (AUDIO_MANAGER.ready) this.ready = true;

        if (!USER_INTERACTION_SET) {
            ctx.save();
            ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2);
            ClickToStart_Overlay(ctx, 1);
            ctx.restore();
        }
    }

    drawScreen (alpha, timedelta) {
        const ctx = this.ctx
        ctx.clearRect(0,0,ctx.canvas.width, ctx.canvas.height);
        const u = this.easeInOutFunc(this.showUserScorePhase);

        ctx.save();
        ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2 - (u*ctx.canvas.height));
        ctx.globalAlpha = alpha;

        this.drawHeader(ctx, timedelta);
        this.drawQuestion(ctx, timedelta);
        this.drawResponses(ctx, timedelta);
        this.drawTimer(ctx, timedelta);

        ctx.restore();

        if (this.scoreScreen && this.showUserScorePhase > 0) {
            ctx.save();
            ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2 + ((1-u)*ctx.canvas.height));
            this.scoreScreen.update(alpha, timedelta);
            ctx.restore();
        }
    }

    drawHeader(ctx, timedelta) {
        ctx.save();
        const header = "Music Trivia";

        const startingFontSize  = 16;
        const tartgetFontSize = 5;
        ctx.font = tartgetFontSize + "rem " + this.font;
        const targetTextMetrics = ctx.measureText(header);
        const targetTextHeight = targetTextMetrics.fontBoundingBoxAscent + targetTextMetrics.fontBoundingBoxDescent;
        const targetYPos = -ctx.canvas.height/2 + targetTextHeight + 10;
        
        let finalFontSize, finalYPos;

        if (this.openingAnimationPhase <= 1/4) {
            ctx.font = startingFontSize + "rem " + this.font;
            const startingTextMetrics = ctx.measureText(header);
            const startingTextHeight = startingTextMetrics.fontBoundingBoxAscent + startingTextMetrics.fontBoundingBoxDescent;

            const startingYPos = startingTextHeight/4;
            
            const t = this.openingAnimationPhase*4;
            const u = this.easeInOutFunc(t);
            finalFontSize = (startingFontSize*(1-u)) + (tartgetFontSize*u);
            finalYPos = (startingYPos*(1-u)) + (targetYPos*u);

        } else {
            finalFontSize = tartgetFontSize;
            finalYPos = targetYPos;
        }

        ctx.font = finalFontSize + "rem " + this.font;
        const finalTextWidth = ctx.measureText(header).width;

        ctx.fillStyle = "rgb(255, 255, 255)"; 
        ctx.fillText(header, -finalTextWidth/2, finalYPos);

        ctx.restore();
    }

    drawQuestion(ctx, timedelta) {
        ctx.save();

        ctx.font = this.questionFont;
        const textMetrics = ctx.measureText(this.question[0]);
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        //const textWidth = textMetrics.width;
        let startingYPos, targetYPos, finalYPos, t, u;

        if (this.openingAnimationPhase <= 1/4) {
            startingYPos = ctx.canvas.height/2 + textHeight;
            targetYPos = 0;
            t = this.openingAnimationPhase*4;
            u = this.easeInOutFunc(t);
            finalYPos = (startingYPos*(1-u)) + (targetYPos*u);
        } else if (this.openingAnimationPhase < 2/3) {
            finalYPos = 0;
        } else if (this.openingAnimationPhase < 1) {
            startingYPos = 0;
            targetYPos = -ctx.canvas.height/2 + textHeight/4 + 350;
            t = (this.openingAnimationPhase*3)-2;
            u = this.easeInOutFunc(t);
            finalYPos = (startingYPos*(1-u)) + (targetYPos*u);
        } else {
            finalYPos = -ctx.canvas.height/2 + textHeight/4 + 350;
        }

        ctx.fillStyle = "rgb(255, 255, 255)"; 
        for(let i = 0; i < this.question.length; i++){
            ctx.fillText(this.question[i], -ctx.canvas.width/2 + 75, finalYPos+(textHeight*i));
        }
        
        ctx.restore();
    }

    drawResponses(ctx, timedelta) {
        ctx.save();

        const boxWidth = 800;
        const boxHeight = 300;
        const spacing = 50;
        const yOffset = 150+(50*this.question.length-3);
        const borderColorRGB = '128, 128, 128'
        ctx.font = this.answerFont;
        ctx.lineWidth = 6;
        let textMetrics;

        if (!this.showAnswer) {
            const t = this.answerAnimationPhase;
            const uA = (4*t);
            const uB = (4*t-1);
            const uC = (4*t-2);
            const uD = (4*t-3);

            ctx.strokeStyle = "rgba(" + borderColorRGB + "," + uA + ")"; 
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2, -boxHeight-spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, " + uA + ")"; 
            ctx.translate(-boxWidth/2-spacing/2, -boxHeight/2-spacing/2+yOffset);
            for(let i = 0; i < this.answerA.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerA.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerA.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerA.structuredText.length-1) + (i*textHeight));
            }
            ctx.restore();

            ctx.strokeStyle = "rgba(" + borderColorRGB + "," + uB + ")";
            ctx.beginPath();
            ctx.roundRect(spacing/2, -boxHeight-spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, " + uB + ")"; 
            ctx.translate(boxWidth/2+spacing/2, -boxHeight/2-spacing/2+yOffset, boxWidth);
            for(let i = 0; i < this.answerB.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerB.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerB.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerB.structuredText.length-1) + (i*textHeight));   
            }
            ctx.restore();

            ctx.strokeStyle = "rgba(" + borderColorRGB + "," + uC + ")";
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2, spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, " + uC + ")"; 
            ctx.translate(-boxWidth/2-spacing/2, boxHeight/2+spacing/2+yOffset);
            for(let i = 0; i < this.answerC.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerC.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerC.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerC.structuredText.length-1) + (i*textHeight));
            }
            ctx.restore();

            ctx.strokeStyle = "rgba(" + borderColorRGB + "," + uD + ")";
            ctx.beginPath();
            ctx.roundRect(spacing/2, spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            ctx.save();
            ctx.fillStyle = "rgba(255, 255, 255, " + uD + ")"; 
            ctx.translate(boxWidth/2+spacing/2, boxHeight/2+spacing/2+yOffset);
            for(let i = 0; i < this.answerD.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerD.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerD.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerD.structuredText.length-1) + (i*textHeight));
            }
            ctx.restore();

        } else {
            const u = this.answerRevealAnimationPhase;
            const incorrectTextColorRGB = 'rgb(' + (255*(1-u) + 64*u) + ',' + (255*(1-u) + 64*u) + ',' + (255*(1-u) + 64*u) + ')';
            const incorrectBorderColorRGB = 'rgb(' + (128*(1-u) + 64*u) + ',' + (128*(1-u) + 64*u) + ',' + (128*(1-u) + 64*u) + ')';
            const correctTextColorRGB = "rgb(255, 255, 255)";
            const correctBoxColorRGB = 'rgb(' + (128*(1-u)) + ',' + (128*(1-u) + 255*u) + ',' + (128*(1-u)) + ')';

            ctx.save();
            ctx.strokeStyle = this.answerA.correct?correctBoxColorRGB:incorrectBorderColorRGB;
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2, -boxHeight-spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            if (this.answerA.correct) { // for the text fill
                ctx.fillStyle = correctTextColorRGB;
            } else {
                ctx.fillStyle = incorrectTextColorRGB;
            }
            ctx.translate(-boxWidth/2-spacing/2, -boxHeight/2-spacing/2+yOffset);
            for(let i = 0; i < this.answerA.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerA.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerA.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerA.structuredText.length-1) + (i*textHeight));
            }
            ctx.translate(0, boxHeight/2);
            this.drawUserResponses(this.answerA.responseCode, ctx, timedelta);
            ctx.restore();
            
            ctx.save();
            ctx.strokeStyle = this.answerB.correct?correctBoxColorRGB:incorrectBorderColorRGB; 
            ctx.beginPath();
            ctx.roundRect(spacing/2, -boxHeight-spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            if (this.answerB.correct) { // for the text fill
                ctx.fillStyle = correctTextColorRGB;
            } else {
                ctx.fillStyle = incorrectTextColorRGB;
            }
            ctx.translate(boxWidth/2+spacing/2, -boxHeight/2-spacing/2+yOffset, boxWidth);
            for(let i = 0; i < this.answerB.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerB.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerB.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerB.structuredText.length-1) + (i*textHeight));   
            }
            ctx.translate(0, boxHeight/2);
            this.drawUserResponses(this.answerB.responseCode, ctx, timedelta);
            ctx.restore();
            
            ctx.save();
            ctx.strokeStyle = this.answerC.correct?correctBoxColorRGB:incorrectBorderColorRGB; 
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2, spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            if (this.answerC.correct) { // for the text fill
                ctx.fillStyle = correctTextColorRGB;
            } else {
                ctx.fillStyle = incorrectTextColorRGB;
            }
            ctx.translate(-boxWidth/2-spacing/2, boxHeight/2+spacing/2+yOffset);
            for(let i = 0; i < this.answerC.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerC.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerC.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerC.structuredText.length-1) + (i*textHeight));
            }
            ctx.translate(0, boxHeight/2);
            this.drawUserResponses(this.answerC.responseCode, ctx, timedelta);
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = this.answerD.correct?correctBoxColorRGB:incorrectBorderColorRGB;
            ctx.beginPath();
            ctx.roundRect(spacing/2, spacing/2+yOffset, boxWidth, boxHeight, 10);
            ctx.stroke();
            if (this.answerD.correct) { // for the text fill
                ctx.fillStyle = correctTextColorRGB;
            } else {
                ctx.fillStyle = incorrectTextColorRGB;
            }
            ctx.translate(boxWidth/2+spacing/2, boxHeight/2+spacing/2+yOffset);
            for(let i = 0; i < this.answerD.structuredText.length; i++) {
                textMetrics = ctx.measureText(this.answerD.structuredText[i]);
                const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
                ctx.fillText(this.answerD.structuredText[i], -textMetrics.width/2, (textHeight/2) - ((textHeight/4)*this.answerD.structuredText.length-1) + (i*textHeight));
            }
            ctx.translate(0, boxHeight/2);
            this.drawUserResponses(this.answerD.responseCode, ctx, timedelta);
            ctx.restore();
        }

        ctx.restore();
    }

    drawUserResponses(responseCode, ctx) {
        const spacing = 40;
        const totalResponses = this.userResponses.reduce(
            (accumulator, userResponse) => {
                if (userResponse.responseCode === responseCode) return accumulator + 1;
                else return accumulator;
            },0);
        const maxResponseIndex = totalResponses-1;
        const midIndex = maxResponseIndex/2;
        let responseIndex = -1;

        if (this.userResponseRevealAnimationPhase <= 0) return;
        for (const userResponse of this.userResponses) {
            if (userResponse.responseCode === responseCode) {
                responseIndex++;
                for (const userIcon of this.userIcons) {
                    if (userIcon.clientId === userResponse.clientId) {
                        ctx.save();
                        if (totalResponses > 0) ctx.translate(-spacing*(maxResponseIndex-responseIndex-midIndex) + spacing*(responseIndex-midIndex),0);
                        userIcon.iconObj.drawIcon(this.userResponseRevealAnimationPhase);
                        ctx.restore();
                    }
                }
            }
        }

    }

    drawTimer(ctx, timedelta) {
        ctx.save();

        if (this.answerAnimationPhase >= 1 && !this.timerVisible) this.timerVisible = true;

        if (this.timerVisible) {
            if (this.timerYOffeset > 0) this.timerYOffeset -= (20/1000)*timedelta;

            ctx.fillStyle = "rgb(255, 255, 255)"; 
            const barWidth = ctx.canvas.width * (this.timer/this.responseSubmissionDuration);
            ctx.fillRect(-ctx.canvas.width/2, ctx.canvas.height/2 - 20 + this.timerYOffeset, barWidth, 20);
        }

        ctx.restore();
    }

    // generateUserIcons(userList) {
    //     const icons = [];
    //     for (let user of userList) {
    //         const icon = {
    //             clientId: user.clientId,
    //             iconObj: new UserIcon(this.ctx, user.userData, this.font, 25, {showName: false})
    //         }
    //         icons.push(icon);
    //     }
    //     return icons;
    // }
}