import config from "../../shared/client_config.json" with { type: 'json' };
import { breakUpLine } from "../../shared/lyricsUtils.js";
import { decodeTriviaQuestion } from "../../shared/miscUtils.js";
import { BACKGROUND_COLOR, DEBUG_MODE, FONT } from "../../shared/settings.js";
import { ClickToStart_Overlay } from "../overlays/ClickToStart.js";
import { ScoreScreen } from "../overlays/ScoreScreen.js";
import { getTrackInfo } from "../utilities/SpotifyPlayer.js";
import { generateUserIcons } from "../utilities/UserIcon.js";
import { DiscoverNewMusic_Module } from "./DiscoverNewMusic.js";

//TODO: Add more styling, implement trivia score board

export class MusicTriviaType1_Scene {
    constructor(params) {
        this.sceneType = "music_trivia_type1";
        this.ctx = params.ctx;
        this.errFlag = false;
        this.errMsg = undefined;

        this.dicoverNewMusicModule = new DiscoverNewMusic_Module({...params, fadeout: false});

        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 1;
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
        this.showUserScorePhase = 0;
        this.scoreScreen;
    }

    async update(timestamp, timedelta) {
        if (!this.ready) {
            await this.setupScene(timestamp, timedelta);
            return;
        }

        // play the discover new music scene first
        if (!this.dicoverNewMusicModule.sceneComplete) {
            if (this.dicoverNewMusicModule.finalizeScene)this.drawScreen(this.opacity, timedelta); // start drawing the trivia screen if the DNM scene is about to finish up
            await this.dicoverNewMusicModule.update(timestamp, timedelta);
            return;
        }

        if (this.finalizeScene && this.opacity > 0) {
            this.opacity = Math.max(this.opacity - timedelta/3000, 0);
        }

        if (this.openingAnimationPhase < 1) this.openingAnimationPhase += timedelta/2500;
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

        this.ready = true;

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

        this.drawBackgroundElements(ctx);
        this.drawHeader(ctx);
        this.drawQuestion(ctx);
        this.drawResponses(ctx);
        this.drawTimer(ctx, timedelta);

        ctx.restore();

        if (this.scoreScreen && this.showUserScorePhase > 0) {
            ctx.save();
            ctx.translate(ctx.canvas.width/2, ctx.canvas.height/2 + ((1-u)*ctx.canvas.height));
            this.scoreScreen.update(alpha, timedelta);
            ctx.restore();
        }
    }

    drawHeader(ctx) {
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

        //ctx.fillStyle = "rgb(255, 255, 255)"; 
        const readableColor = {r:255, g:255, b:255};
        const stylishColor1 = {r:228, g:0, b:120};
        const stylishColor2 = {r:0, g:240, b:255};

        const u = Math.min(this.openingAnimationPhase*4,1);
        const gradient = ctx.createLinearGradient(-finalTextWidth/2, finalYPos, (-finalTextWidth/2)+finalTextWidth, finalYPos);
        gradient.addColorStop(0, "rgb(" + (stylishColor1.r*(1-u) + readableColor.r*u) + "," + (stylishColor1.g*(1-u) + readableColor.g*u) + "," + (stylishColor1.b*(1-u) + readableColor.b*u) + ")");
        gradient.addColorStop(1, "rgb(" + (stylishColor2.r*(1-u) + readableColor.r*u) + "," + (stylishColor2.g*(1-u) + readableColor.g*u) + "," + (stylishColor2.b*(1-u) + readableColor.b*u) + ")");
        ctx.fillStyle = gradient;
        ctx.fillText(header, -finalTextWidth/2, finalYPos);

        ctx.restore();
    }

    drawQuestion(ctx) {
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

    drawResponses(ctx) {
        ctx.save();

        const boxWidth = 800;
        const boxHeight = 300;
        const spacing = 50;
        const yOffset = 150+(50*this.question.length-3);
        const borderColor = {r:225, g:225, b:225};
        const backgroundColor = {r:95, g:10, b:95};

        ctx.font = this.answerFont;
        ctx.lineWidth = 6;
        let textMetrics;

        if (!this.showAnswer) {
            const t = this.answerAnimationPhase;
            const uA = (4*t);
            const uB = (4*t-1);
            const uC = (4*t-2);
            const uD = (4*t-3);

            ctx.fillStyle = "rgba(" + backgroundColor.r + "," + backgroundColor.g + "," + backgroundColor.b + "," + uA + ")";
            ctx.strokeStyle = "rgba(" + borderColor.r + "," + borderColor.g + "," + borderColor.b + "," + uA + ")";

            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2 + 20, -boxHeight-spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();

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


            //ctx.fillStyle = "rgba(" + backgroundColorRGB + "," + uB + ")";
            ctx.fillStyle = "rgba(" + backgroundColor.r + "," + backgroundColor.g + "," + backgroundColor.b + "," + uB + ")";
            ctx.strokeStyle = "rgba(" + borderColor.r + "," + borderColor.g + "," + borderColor.b + "," + uB + ")";
            
            ctx.beginPath();
            ctx.roundRect(spacing/2 + 20, -boxHeight-spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();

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

            //ctx.fillStyle = "rgba(" + backgroundColorRGB + "," + uC + ")";
            ctx.fillStyle = "rgba(" + backgroundColor.r + "," + backgroundColor.g + "," + backgroundColor.b + "," + uC + ")";
            ctx.strokeStyle = "rgba(" + borderColor.r + "," + borderColor.g + "," + borderColor.b + "," + uC + ")";
            
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2 + 20, spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();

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

            //ctx.fillStyle = "rgba(" + backgroundColorRGB + "," + uD + ")";
            ctx.fillStyle = "rgba(" + backgroundColor.r + "," + backgroundColor.g + "," + backgroundColor.b + "," + uD + ")";
            ctx.strokeStyle = "rgba(" + borderColor.r + "," + borderColor.g + "," + borderColor.b + "," + uD + ")";
            
            ctx.beginPath();
            ctx.roundRect(spacing/2 + 20, spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();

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
            const incorrectTextColorRGB = 'rgb(' + (255*(1-u) + 125*u) + ',' + (255*(1-u) + 125*u) + ',' + (255*(1-u) + 125*u) + ')';
            const correctTextColorRGB = "rgb(255, 255, 255)";

            const incorrectBorderColorRGB = 'rgb(' + (borderColor.r*(1-u) + borderColor.r*0.5*u) + ',' + (borderColor.g*(1-u) + borderColor.g*0.5*u) + ',' + (borderColor.b*(1-u) + borderColor.b*0.5*u) + ')';
            const correctBorderColorRGB = 'rgb(' + (borderColor.r*(1-u) + 0*u) + ',' + (borderColor.g*(1-u) + 255*u) + ',' + (borderColor.b*(1-u) + 0*u) + ')';

            const incorrectFillColorRGB = 'rgb(' + (backgroundColor.r*(1-u) + backgroundColor.r*0.5*u) + ',' + (backgroundColor.g*(1-u) + backgroundColor.g*0.5*u) + ',' + (backgroundColor.b*(1-u) + backgroundColor.b*0.5*u) + ')';
            const correctFillColorRGB = 'rgb(' + (backgroundColor.r*(1-u)) + ',' + (backgroundColor.g*(1-u) + 128*u) + ',' + (backgroundColor.b*(1-u)) + ')';

            ctx.save();
            ctx.strokeStyle = this.answerA.correct?correctBorderColorRGB:incorrectBorderColorRGB;
            ctx.fillStyle = this.answerA.correct?correctFillColorRGB:incorrectFillColorRGB;
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2 + 20, -boxHeight-spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();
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
            this.drawUserResponses(this.answerA.responseCode, ctx);
            ctx.restore();
            
            ctx.save();
            ctx.strokeStyle = this.answerB.correct?correctBorderColorRGB:incorrectBorderColorRGB; 
            ctx.fillStyle = this.answerB.correct?correctFillColorRGB:incorrectFillColorRGB;
            ctx.beginPath();
            ctx.roundRect(spacing/2 + 20, -boxHeight-spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();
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
            this.drawUserResponses(this.answerB.responseCode, ctx);
            ctx.restore();
            
            ctx.save();
            ctx.strokeStyle = this.answerC.correct?correctBorderColorRGB:incorrectBorderColorRGB; 
            ctx.fillStyle = this.answerC.correct?correctFillColorRGB:incorrectFillColorRGB;
            ctx.beginPath();
            ctx.roundRect(-boxWidth-spacing/2 + 20, spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();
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
            this.drawUserResponses(this.answerC.responseCode, ctx);
            ctx.restore();

            ctx.save();
            ctx.strokeStyle = this.answerD.correct?correctBorderColorRGB:incorrectBorderColorRGB;
            ctx.fillStyle = this.answerD.correct?correctFillColorRGB:incorrectFillColorRGB;
            ctx.beginPath();
            ctx.roundRect(spacing/2 + 20, spacing/2+yOffset + 20, boxWidth, boxHeight, 10);
            ctx.fill();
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
            this.drawUserResponses(this.answerD.responseCode, ctx);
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

            const gradient = ctx.createLinearGradient(-ctx.canvas.width/2, ctx.canvas.height/2 - 20 + this.timerYOffeset, ctx.canvas.width/2, ctx.canvas.height/2 - 20 + this.timerYOffeset);
            gradient.addColorStop(0, "#E40078");
            gradient.addColorStop(1, "#00F0FF");
            ctx.fillStyle = gradient;

            const barWidth = ctx.canvas.width * (this.timer/this.responseSubmissionDuration);
            ctx.fillRect(-ctx.canvas.width/2, ctx.canvas.height/2 - 20 + this.timerYOffeset, barWidth, 20);
        }

        ctx.restore();
    }

    drawBackgroundElements(ctx) {
        ctx.save();
        const dot1 = {x: 0, y: -ctx.canvas.height*1.75, r: ctx.canvas.width};

        const gradient1 = ctx.createRadialGradient(dot1.x, dot1.y, 25, dot1.x, dot1.y, dot1.r);
        const phase = Math.min(4*this.openingAnimationPhase,1);
        const bkgrndColor = {r:22, g:2, b:36};
        const dotColor = {r:228, g:0, b:120};
        const blendedColor = {r: (dotColor.r*phase)+(bkgrndColor.r*(1-phase)), g: (dotColor.g*phase)+(bkgrndColor.g*(1-phase)), b: (dotColor.b*phase)+(bkgrndColor.b*(1-phase))};
        gradient1.addColorStop(0, "rgb(" + blendedColor.r + "," + blendedColor.g + "," + blendedColor.b + ")");
        gradient1.addColorStop(1, BACKGROUND_COLOR);

        ctx.beginPath();
        ctx.arc(dot1.x, dot1.y,dot1.r,0,2*Math.PI);
        ctx.fillStyle = gradient1;
        ctx.fill();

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