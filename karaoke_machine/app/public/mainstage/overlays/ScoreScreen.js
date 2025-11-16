import { BACKGROUND_COLOR, FONT } from "../../shared/settings.js";
import { generateUserIcons } from "../utilities/UserIcon.js";

// required trackInfo proerties: title, artist, albumArt (Image object)
export class ScoreScreen {
    constructor(ctx, responses, scores) {
        this.ctx = ctx;
        this.font = FONT;
        this.header = 'Scoreboard';
        this.responses = responses;

        this.userScores = scores.map(userScore => {
            let answeredCorrectly = false;
            for (const userResponse of responses) {
                if (userResponse.clientId === userScore.clientId && userResponse.responseCode === 0) answeredCorrectly = true;
            }
            return {...userScore, answeredCorrectly: answeredCorrectly};
        });

        //this.randomizeScores(); // TODO: remove me
        this.barPhase = 0;
        this.correctAnswerPhase = 0;
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

        this.axisYPos = this.ctx.canvas.height/2 - 150;
        this.iconsize = 35;
        this.barWidth = Math.min(70, (this.ctx.canvas.width/1.5)/USERLIST.length);
        this.spacing = Math.min(25, ((this.ctx.canvas.width/1.5) - (this.barWidth * USERLIST.length))/(USERLIST.length-1));
        this.unitHeight = this.calculateUnitHeight();
        this.userIcons = generateUserIcons(this.ctx, USERLIST, this.iconsize, this.font);
        this.iconGroupingWidth = (2 * this.iconsize * USERLIST.length) + (this.spacing * (USERLIST.length-1));
    }

    update(alpha, timedelta) {

        if (this.barPhase < 1) this.barPhase += timedelta/1500
        else if (this.barPhase >= 1 && this.correctAnswerPhase < 1) this.correctAnswerPhase += timedelta/750;

        this.drawScreen(alpha);
    }

    drawScreen (alpha) {
        const ctx = this.ctx;
        ctx.save()
        ctx.globalAlpha = alpha;

        this.drawHeader();
        this.drawGraphAxis();
        this.drawPlayerScores();

        ctx.restore();
    }

    drawHeader() {
        const ctx = this.ctx;

        ctx.save();
        const header = this.header;

        ctx.font = "5rem " + this.font;
        const textMetrics = ctx.measureText(header);
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const textWidth = ctx.measureText(header).width;
        const ypos = -ctx.canvas.height/2 + textHeight + 50;

        const gradient1 = ctx.createLinearGradient(-textWidth/2, ypos, (-textWidth/2)+textWidth, ypos);
        gradient1.addColorStop(0, "#E40078");
        gradient1.addColorStop(1, "#00F0FF");
        ctx.fillStyle = gradient1;
        ctx.fillText(header,-textWidth/2, ypos);

        ctx.restore();
    }

    drawGraphAxis() {
        const ctx = this.ctx;
        ctx.save();

        const u = this.easeInOutFunc(this.barPhase);
        const axisWidth = ctx.canvas.width/1.25;

        const pos = {x: -(u*axisWidth/2), y: this.axisYPos}

        const gradient1 = ctx.createLinearGradient(pos.x, pos.y, pos.x + u*axisWidth, pos.y);
        gradient1.addColorStop(0, "#E40078");
        gradient1.addColorStop(1, "#00F0FF");

        ctx.fillStyle = gradient1;
        ctx.fillRect(pos.x, pos.y, u*axisWidth, 5);

        ctx.restore();
    }
    
    drawUserIcons() {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(-this.iconGroupingWidth/2 + 20, this.axisYPos + 70);

        for (const userIcon of this.userIcons) {
            userIcon.iconObj.drawIcon(this.barPhase);
            ctx.translate(this.iconGroupingWidth/(this.userIcons.length-1), 0);
        }

        ctx.restore();
    }

    drawPlayerScores() {
        const ctx = this.ctx;
        ctx.save();
        //ctx.fillStyle = 'rgb(255, 255, 255)';
        ctx.translate(-this.iconGroupingWidth/2 - this.spacing + 10, 0);

        const u = this.easeInOutFunc(this.barPhase);
        const w = this.easeInOutFunc(this.correctAnswerPhase);
        const baseBarColor = '#d3d3d3';

        let index = 0;

        for (const userScore of this.userScores) {
            let barHeight;
            let addedHeight = 0;

            if (userScore.answeredCorrectly && this.barPhase < 1) {
                barHeight = Math.max(0,this.unitHeight * (userScore.score-1) * u);

                //ctx.fillStyle = 'rgb(255, 255, 255)';
                ctx.fillStyle = baseBarColor;
                ctx.fillRect(0, this.axisYPos, this.barWidth, -barHeight * 0.95); // draw smaller bar so bottom edges of bar are square
                ctx.beginPath();
                ctx.roundRect(0, this.axisYPos, this.barWidth, -barHeight, 20);
                ctx.closePath();
                ctx.fill();

            } else if (userScore.answeredCorrectly && this.barPhase >= 1) {
                barHeight = Math.max(0, this.unitHeight * (userScore.score-1));
                addedHeight =  this.unitHeight * w;

                // draw added score section first
                ctx.fillStyle = 'rgb(0, 255, 0)';
                if ((userScore.score-1) > 0) {
                    ctx.beginPath();
                    ctx.roundRect(0, this.axisYPos - barHeight + 30, this.barWidth, -30 - (this.unitHeight * w), 20);
                    ctx.closePath();
                    ctx.fill();
                } else { // handle first score case where we're adding from the axis
                    ctx.fillRect(0, this.axisYPos - barHeight, this.barWidth, -this.unitHeight * w * 0.95); // draw smaller bar so bottom edges of bar are square
                    ctx.beginPath();
                    ctx.roundRect(0, this.axisYPos - barHeight, this.barWidth, -this.unitHeight * w, 20);
                    ctx.closePath();
                    ctx.fill();
                }

                // then draw rest of the bar
                //ctx.fillStyle = 'rgb(255, 255, 255)';
                ctx.fillStyle = baseBarColor;
                ctx.fillRect(0, this.axisYPos, this.barWidth, -barHeight * 0.95); // draw smaller bar so bottom edges of bar are square
                ctx.beginPath();
                ctx.roundRect(0, this.axisYPos, this.barWidth, -barHeight, 20);
                ctx.closePath();
                ctx.fill();

            } else {
                barHeight = this.unitHeight * userScore.score * u;
                //ctx.fillStyle = 'rgb(255, 255, 255)';
                ctx.fillStyle = baseBarColor;
                ctx.fillRect(0, this.axisYPos, this.barWidth, -barHeight * 0.95); // draw smaller bar so bottom edges of bar are square
                ctx.beginPath();
                ctx.roundRect(0, this.axisYPos, this.barWidth, -barHeight, 20);
                ctx.closePath();
                ctx.fill();
            }

            // Draw score text
            ctx.save();
            ctx.translate(this.barWidth/2, this.axisYPos - barHeight - addedHeight - 50);
            const userIcon = this.userIcons[index];
            try {
            userIcon.iconObj.drawIcon(this.barPhase);
            } catch {}

            ctx.translate(0, 110);
            ctx.font = "3rem " + this.font;
            const displayScore = Math.round((barHeight + addedHeight)/this.unitHeight);
            const textWidth = ctx.measureText(displayScore).width;
            ctx.fillStyle = BACKGROUND_COLOR;
            ctx.fillText(displayScore,-textWidth/2, 0);
            ctx.restore();

            ctx.translate(this.iconGroupingWidth/(this.userIcons.length-1), 0);
            index++;
        }

        ctx.restore();
    }

    calculateUnitHeight() {
        const ctx = this.ctx;
        ctx.save();

        ctx.font = "5rem " + this.font;
        const textMetrics = ctx.measureText(this.header);
        const textHeight = textMetrics.fontBoundingBoxAscent + textMetrics.fontBoundingBoxDescent;
        const ylimit = -ctx.canvas.height/2 + textHeight + 250;
        ctx.restore();

        let maxScore = 1;
        for (const userScore of this.userScores) {
            if (userScore.score > maxScore) maxScore = userScore.score;
        }

        return (this.axisYPos - ylimit)/maxScore;
    }

    // test function for development
    randomizeScores() {
        const winner = this.userScores[Math.floor(Math.random() * this.userScores.length)].clientId;
        for (const userScore of this.userScores) {
            userScore.score = Math.floor(Math.random() * 20);
            if (userScore.clientId === winner) userScore.answeredCorrectly = true;
        }
        console.log("Ranomized Scores:", this.userScores);
    }
}