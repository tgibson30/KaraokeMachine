import { BACKGROUND_COLOR, DEBUG_MODE, FONT } from "../../shared/settings.js";

// based on the status of the application
export class GettingStartedInfo_Module {
    constructor(params) {
        this.sceneType = "GettingStartedInfo";

        this.ctx = params.ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;
        
        this.phoneScreen_color = {r:145, g:33, b:186};

        this.ready = true;
        this.finalizeScene = false;
        this.sceneComplete = false;
        this.font = FONT;
        this.fadein = true;
        this.fadeout = false;
        this.opacity = 0;
        this.endbuffertime = 0;

        this.animationStage = 0;
        this.phase = 0;
        this.text_yscrolloffset = 0;
        this.text_yscrolloffset_old = 0;
        this.text_yscrolloffset_new = 0;

        this.subanimation_timer = 0;
        this.subanimation_fadein = true;
        this.subanimation_fadeout = false;
        this.subanimation_complete = true;
        this.subanimation_opaciity = 0;
        this.subanimation_duration = 0;

        this.lyricglyphproperties = [0.7,0.4, 0.8,0.6];
        this.easeInOutFunc = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        this.easeInFunc = x => 1 - (1 - x) * (1 - x);
    }

    async update(timestamp,timedelta) {
        let ctx = this.ctx;
        
        if (this.opacity < 1 && this.fadein) this.opacity = Math.min(this.opacity += timedelta/600,1);
        else if (this.fadein) this.fadein = false;
        if (this.opacity > 0 && this.fadeout) this.opacity = Math.max(this.opacity -= timedelta/600,0);

        if (this.subanimation_complete && !this.finalizeScene) {
            if (this.animationStage <= 0) {
                this.animationStage = 1;
                this.subanimation_duration = 4000;
            } else if (this.animationStage <= 1) {
                this.animationStage = 2;
                this.subanimation_duration = 4500;
            } else if (this.animationStage <= 2) {
                this.animationStage = 3;
                this.subanimation_duration = 4500;
            }
            this.subanimation_complete = false;
            this.subanimation_fadein = true;
            this.subanimation_fadeout = false;
            this.subanimation_timer = 0;
            if (DEBUG_MODE) console.log("Starting phase " + this.animationStage);
        }
        
        this.drawScreen(ctx, this.opacity, timedelta);

        if (this.finalizeScene == true) {
            if (this.endbuffertime <= 0) {
                if (this.fadeout == false) this.fadeout = true;
                if (this.opacity <= 0) this.sceneComplete = true;
            } else this.endbuffertime -= timedelta;
        }
    }

    drawScreen(ctx, alpha, timedelta) {
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);

        ctx.save();
        ctx.translate(this.screenWidth/2, this.screenHeight/2);

        const static_text_x = -1000
        const dynamic_text_x = -385
        const text_y = -550;
        const text_yoffset = 300;

        const bkgrndColor = {r:22, g:2, b:36};
        const stylishColor1 = {r:228, g:0, b:120};
        const stylishColor2 = {r:0, g:240, b:255};
        const blendedColor1 = {r: (stylishColor1.r*alpha)+(bkgrndColor.r*(1-alpha)), g: (stylishColor1.g*alpha)+(bkgrndColor.g*(1-alpha)), b: (stylishColor1.b*alpha)+(bkgrndColor.b*(1-alpha))};
        const blendedColor2 = {r: (stylishColor2.r*alpha)+(bkgrndColor.r*(1-alpha)), g: (stylishColor2.g*alpha)+(bkgrndColor.g*(1-alpha)), b: (stylishColor2.b*alpha)+(bkgrndColor.b*(1-alpha))};

        const text_yscrolloffset_target = -this.animationStage * text_yoffset;
        //if (this.text_yscrolloffset > text_yscrolloffset_target + 1) this.text_yscrolloffset -= (Math.abs(text_yoffset)/1000)*timedelta;

        this.phase = Math.min(this.phase + timedelta/1000, 1)
        if ((this.text_yscrolloffset !== text_yscrolloffset_target) && (text_yscrolloffset_target !== this.text_yscrolloffset_new)) {
            this.text_yscrolloffset_old = this.text_yscrolloffset;
            this.text_yscrolloffset_new = text_yscrolloffset_target;
            this.phase = 0;
        }

        const u = this.easeInOutFunc(this.phase);
        this.text_yscrolloffset = ((1-u) * this.text_yscrolloffset_old) + (u * this.text_yscrolloffset_new);

        ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")"; 
        ctx.font = "4.5rem " + this.font;
        ctx.fillText("Use your phone to", static_text_x, text_y);
        ctx.fillText("", dynamic_text_x, text_y - this.text_yscrolloffset); // place holder

        let text = "add songs to the queue";
        let textWidth = ctx.measureText(text).width;
        const gradient1 = ctx.createLinearGradient(dynamic_text_x, text_y - text_yoffset - this.text_yscrolloffset, dynamic_text_x+textWidth, text_y - text_yoffset - this.text_yscrolloffset);
        gradient1.addColorStop(0, "rgb(" + blendedColor1.r + "," + blendedColor1.g + "," + blendedColor1.b + ")");
        gradient1.addColorStop(1, "rgb(" + blendedColor2.r + "," + blendedColor2.g + "," + blendedColor2.b + ")");
        ctx.fillStyle = gradient1;
        ctx.fillText(text, dynamic_text_x, text_y - text_yoffset - this.text_yscrolloffset);

        text = "answer trivia questions";
        textWidth = ctx.measureText(text).width;
        const gradient2 = ctx.createLinearGradient(dynamic_text_x, text_y - 2*text_yoffset - this.text_yscrolloffset, dynamic_text_x+textWidth, text_y - 2*text_yoffset - this.text_yscrolloffset);
        gradient2.addColorStop(0, "rgb(" + blendedColor1.r + "," + blendedColor1.g + "," + blendedColor1.b + ")");
        gradient2.addColorStop(1, "rgb(" + blendedColor2.r + "," + blendedColor2.g + "," + blendedColor2.b + ")");
        ctx.fillStyle = gradient2;
        ctx.fillText(text, dynamic_text_x, text_y - 2*text_yoffset - this.text_yscrolloffset);

        text = "get real time lyrics";
        textWidth = ctx.measureText(text).width;
        const gradient3 = ctx.createLinearGradient(dynamic_text_x, text_y - 3*text_yoffset - this.text_yscrolloffset, dynamic_text_x+textWidth, text_y - 3*text_yoffset - this.text_yscrolloffset);
        gradient3.addColorStop(0, "rgb(" + blendedColor1.r + "," + blendedColor1.g + "," + blendedColor1.b + ")");
        gradient3.addColorStop(1, "rgb(" + blendedColor2.r + "," + blendedColor2.g + "," + blendedColor2.b + ")");
        ctx.fillStyle = gradient3;
        ctx.fillText(text, dynamic_text_x, text_y - 3*text_yoffset - this.text_yscrolloffset);

        const text_height = 75;
        const text_window = 0.3*text_height; 
        ctx.fillStyle = "#160224"; // Match background color
        ctx.fillRect(dynamic_text_x, -this.screenHeight/2, 800, Math.abs((-this.screenHeight/2) - text_y + text_height));
        ctx.fillRect(dynamic_text_x, text_y + text_window, 800, Math.abs(text_y + text_window - this.screenHeight/2));

        this.drawBackgroundElements(ctx,this.opacity);
        this.drawPhone(ctx, alpha, timedelta);

        ctx.restore();
    }

    drawPhone(ctx, alpha, timedelta) {
        const subanimation_fadeintime = 500;
        const subanimation_fadeouttime = 500;
        const subanimation_prefadeinpause = 1000;
        const subanimation_postfadeinpause = 500; //this.subanimation_duration * 0.2;
        const subanimation_prefadeoutpause = 1000; //this.subanimation_duration * 0.2;

        const subanimation_runtime = this.subanimation_duration - (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_prefadeoutpause + subanimation_fadeouttime);
        
        const phonewidth = 700;
        const phoneheight = 1200;
        const bezel = 25;
        const cornerradius = 90;
        const phoneyoffset = 150;
        const notchwith = 250;
        const notchheight = 60;

        ctx.beginPath();
        ctx.fillStyle = "rgba(50, 50, 50, " + alpha + ")"; 
        ctx.roundRect(-phonewidth/2,(-phoneheight/2)+phoneyoffset,phonewidth,phoneheight,cornerradius);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + this.phoneScreen_color.r + "," + this.phoneScreen_color.g + "," + this.phoneScreen_color.b + "," + alpha + ")";
        ctx.roundRect(-1*(phonewidth-(bezel*2))/2,(-(phoneheight-(bezel*2))/2)+phoneyoffset,phonewidth-(bezel*2),phoneheight-(bezel*2),cornerradius-25);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = "rgba(50, 50, 50, " + alpha + ")";  
        ctx.roundRect(-notchwith/2,(-(phoneheight-(bezel*2))/2)+phoneyoffset + 20,notchwith,notchheight,notchheight);
        ctx.closePath();
        ctx.fill();

        let blockystartpos;
        let blockwidth = phonewidth*0.75;
        let blockheight;
        let numblocks;
        let spacing;

        // draw the screen
        if (this.animationStage == 1) {
            blockystartpos = (-(phoneheight-(bezel*2))/2)+phoneyoffset + 100;
            blockheight = 125;
            numblocks = 3;
            spacing = 30;

            if (this.subanimation_fadein && (this.subanimation_timer > subanimation_prefadeinpause)) {
                this.subanimation_opaciity += (1/subanimation_fadeintime)*timedelta;
                if (this.subanimation_opaciity >= 1) this.subanimation_fadein = false;
            }

            if (this.subanimation_fadeout) {
                this.subanimation_opaciity -= (1/subanimation_fadeouttime)*timedelta;
                if (this.subanimation_opaciity <= 0) {
                    this.subanimation_fadeout = false;
                    this.subanimation_complete = true;
                }
            }

            // draw the stationary blocks
            let pop = 50;
            //ctx.fillStyle = "rgba(255, 255, 255, " + this.subanimation_opaciity + ")";
            ctx.fillStyle = "rgba(" + Math.min(this.phoneScreen_color.r + pop,255) + "," + Math.min(this.phoneScreen_color.g + pop,255) + "," + Math.min(this.phoneScreen_color.b + pop,255) + "," + this.subanimation_opaciity + ")"; 
            for (let i = 0; i < numblocks; i++) {
                ctx.beginPath();
                ctx.roundRect(-blockwidth/2,blockystartpos + (i*(blockheight+spacing)) + spacing,blockwidth,blockheight,25);
                ctx.closePath();
                ctx.fill();
            }
            
            if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause)) {
                // draw the animated  block (logic depends on if we are in the fade out phase)
                const ypos = blockystartpos + (3*(blockheight+spacing)) + spacing;
                ctx.beginPath();

                if (this.subanimation_timer <= (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime)) {
                    
                    const animatedblock_phase = (this.subanimation_timer - (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause))/subanimation_runtime;
                    const u = this.easeInFunc(animatedblock_phase)
                    const animatedblock_offset = 300;
                    
                    ctx.roundRect(-blockwidth/2, ypos + ((1-u) * animatedblock_offset), blockwidth, blockheight, 25);
                    ctx.closePath();
                    ctx.fillStyle = "rgba(255, 255, 255, " + this.subanimation_opaciity + ")"; 
                    ctx.fill();
                } else {
                    ctx.roundRect(-blockwidth/2, ypos, blockwidth, blockheight, 25);
                    ctx.closePath();
                    ctx.fillStyle = "rgba(255, 255, 255, " + this.subanimation_opaciity + ")"; 
                    ctx.fill();    
                }

                if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime + subanimation_prefadeoutpause)) {
                    this.subanimation_fadeout = true;
                }
            }
        } else if (this.animationStage == 2) {
            blockystartpos = (-(phoneheight-(bezel*2))/2)+phoneyoffset + 220;
            blockwidth = phonewidth*0.40;
            blockheight = 350;
            numblocks = 3;
            spacing = 30;

            if (this.subanimation_fadein && (this.subanimation_timer > subanimation_prefadeinpause)) {
                this.subanimation_opaciity += (1/subanimation_fadeintime)*timedelta;
                if (this.subanimation_opaciity >= 1) this.subanimation_fadein = false;
            }

            if (this.subanimation_fadeout) {
                this.subanimation_opaciity -= (1/subanimation_fadeouttime)*timedelta;
                if (this.subanimation_opaciity <= 0) {
                    this.subanimation_fadeout = false;
                    this.subanimation_complete = true;
                }
            }

            let blockalphaoffset = 0;
            let staralphaoffset = -1;
            if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause)) {
                if (this.subanimation_timer <= (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime)) {
                    const animatedblock_phase = (this.subanimation_timer - (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause))/subanimation_runtime;
                    if (animatedblock_phase < 0.5) {
                        blockalphaoffset = animatedblock_phase;
                    } else {
                        blockalphaoffset = 0.5;
                        staralphaoffset = 2*animatedblock_phase - 2;
                    }
                } else {
                    blockalphaoffset = 0.5;
                    staralphaoffset = 0;
                }
            }
 
            let pop = 50;
            let xoffset;
            for (let i = 0; i < 2; i++) {
                for (let j = 0; j < 2; j++) {
                    ctx.beginPath();
                    if (j == 0) xoffset = spacing/2;
                    else xoffset = -spacing/2;
                    ctx.roundRect(-j*(j+1)*(blockwidth/2)+xoffset,blockystartpos+(i*(blockheight+spacing))+spacing,blockwidth,blockheight,25);
                    ctx.closePath();
                    //if ((i == 0) && (j == 0)) ctx.fillStyle = "rgba(250, 50, 250, " + this.subanimation_opaciity + ")";
                    //else ctx.fillStyle = "rgba(250, 50, 250, " + (this.subanimation_opaciity - blockalphaoffset) + ")";
                    if ((i == 0) && (j == 0)) ctx.fillStyle = "rgba(" + Math.min(this.phoneScreen_color.r + pop,255) + "," + Math.min(this.phoneScreen_color.g + pop,255) + "," + Math.min(this.phoneScreen_color.b + pop,255) + "," + this.subanimation_opaciity + ")";
                    else ctx.fillStyle = "rgba(" + Math.min(this.phoneScreen_color.r + pop,255) + "," + Math.min(this.phoneScreen_color.g + pop,255) + "," + Math.min(this.phoneScreen_color.b + pop,255) + "," + (this.subanimation_opaciity - blockalphaoffset) + ")";
                    
                    ctx.fill();
                }
            }

            const starx = (blockwidth/2)+(spacing/2);
            const stary = blockystartpos+spacing+blockheight/2;
            this.drawStar(ctx, starx, stary, 40, 80, 5, 0.5*Math.PI*staralphaoffset, "rgba(255, 223, 0, " + (this.subanimation_opaciity + staralphaoffset) + ")");

            if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime + subanimation_prefadeoutpause)) {
                this.subanimation_fadeout = true;
            }
        } else if (this.animationStage == 3) {
            blockystartpos = (-(phoneheight-(bezel*2))/2)+phoneyoffset + 250;
            const maxblockwidth = 1.25*blockwidth;
            blockheight = 125;
            spacing = 30;

            if (this.subanimation_fadein && (this.subanimation_timer > subanimation_prefadeinpause)) {
                this.subanimation_opaciity += (1/subanimation_fadeintime)*timedelta;
                if (this.subanimation_opaciity >= 1) this.subanimation_fadein = false;
            }

            if (this.subanimation_fadeout) this.subanimation_opaciity = this.opacity; // this is the last instruction module so this module will fade out with the main program

            let animatedblock_phase = 0;
            if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause)) {
                if (this.subanimation_timer <= (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime)) {
                    animatedblock_phase = (this.subanimation_timer - (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause))/subanimation_runtime;
                } else animatedblock_phase = 1;
            }

            // draw in the ghost lines
            const fade = 50;
            ctx.fillStyle = "rgba(" + Math.max(this.phoneScreen_color.r - fade,0) + "," + Math.max(this.phoneScreen_color.g - fade,0) + "," + Math.max(this.phoneScreen_color.b - fade,0) + "," + this.subanimation_opaciity + ")";
            for (let i = 0; i < this.lyricglyphproperties.length; i++) {
                const ghostblockwidth = this.lyricglyphproperties[i] * maxblockwidth;
                ctx.beginPath();
                ctx.roundRect(-blockwidth/2,blockystartpos + (i*(blockheight+spacing)) + spacing, ghostblockwidth, blockheight, 25);
                ctx.closePath();
                ctx.fill();
            }

            // draw the active lines based on animation phase
            let pop = 70;
            let sum = this.lyricglyphproperties.reduce((accumulator, current) => accumulator + current);
            let activephase = animatedblock_phase * sum;
            ctx.fillStyle = "rgba(" + Math.min(this.phoneScreen_color.r + pop,255) + "," + Math.min(this.phoneScreen_color.g + pop,255) + "," + Math.min(this.phoneScreen_color.b + pop,255) + "," + this.subanimation_opaciity + ")"; 
            for (let i = 0; i < this.lyricglyphproperties.length; i++) {
                let curblockwidth = this.lyricglyphproperties[i];
                if (activephase >= curblockwidth) activephase -= curblockwidth;
                else if (activephase > 0) {
                    curblockwidth = activephase;
                    activephase = 0;
                } else curblockwidth = 0;

                const activeblockwidth = curblockwidth * maxblockwidth;
                ctx.beginPath();
                ctx.roundRect(-blockwidth/2,blockystartpos + (i*(blockheight+spacing)) + spacing, activeblockwidth, blockheight, 25);
                ctx.closePath();
                ctx.fill();
            }

            if (this.subanimation_timer > (subanimation_prefadeinpause + subanimation_fadeintime + subanimation_postfadeinpause + subanimation_runtime + subanimation_prefadeoutpause)) {
                this.subanimation_fadeout = true;
                this.subanimation_complete = true;
                this.finalizeScene = true;
            }
        }

        this.subanimation_timer += timedelta;
    }

    drawStar(ctx, x, y, radius1, radius2, points, rotation, color) {
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(rotation);

        ctx.beginPath();
        for (let i = 1; i <= 2 * points; i++) {
          let angle = i * Math.PI / points;
          let r = (i % 2 === 0) ? radius1 : radius2;
          let px = r * Math.sin(angle);
          let py = r * Math.cos(angle);
          ctx.lineTo(px, py);
        }
        ctx.closePath();

        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
    }

    drawBackgroundElements(ctx,alpha) {
        ctx.save();
        const dot1 = {x: 0, y: ctx.canvas.height*1.5, r: ctx.canvas.width*0.8};

        const gradient1 = ctx.createRadialGradient(dot1.x, dot1.y, 25, dot1.x, dot1.y, dot1.r);
        const phase = Math.min(4*alpha,1);
        const bkgrndColor = {r:22, g:2, b:36};
        const dotColor = {r:0, g:240, b:255};
        const blendedColor = {r: (dotColor.r*phase)+(bkgrndColor.r*(1-phase)), g: (dotColor.g*phase)+(bkgrndColor.g*(1-phase)), b: (dotColor.b*phase)+(bkgrndColor.b*(1-phase))};
        gradient1.addColorStop(0, "rgb(" + blendedColor.r + "," + blendedColor.g + "," + blendedColor.b + ")");
        gradient1.addColorStop(1, BACKGROUND_COLOR);

        ctx.beginPath();
        ctx.arc(dot1.x, dot1.y,dot1.r,0,2*Math.PI);
        ctx.fillStyle = gradient1;
        ctx.fill();

        ctx.restore();
    }
 }