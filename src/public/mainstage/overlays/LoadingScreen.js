export class LoadingScreen {
    constructor (ctx) {
        this.ctx = ctx;
        this.screenWidth = this.ctx.canvas.width;
        this.screenHeight = this.ctx.canvas.height;

        this.numCircles = 8;
        this.circleSize = 7;
        this.angle = 2*Math.PI/this.numCircles;
        this.color = "rgba(255, 255, 255, 1)";
        this.minSpeed = (2*Math.PI)/2000;
        this.maxSpeed = (2*Math.PI)/2000;
        this.rotation = 0;
        this.minRadius = 50;
        this.maxRadius = 50;

        this.phase = 0;
        this.phaseChangeTime = 1000;
        this.upSwing = true;
        this.phaseChangeDelay = 500;
    }

    update(timedelta) {
        const ctx = this.ctx;
        ctx.save();
        ctx.clearRect(0,0,this.screenWidth,this.screenHeight);
        ctx.fillStyle = this.color;


        if (this.upSwing) {
            this.phase += timedelta/this.phaseChangeTime;
        } else {
            this.phase -= timedelta/this.phaseChangeTime;
        }
        if (this.phase >= 1 || this.phase <= 0) {
            if (this.phase > 1) {
                this.phase = 1;
            }
            if (this.phase < 0) {
                this.phase = 0;
            }
            
            if (this.upSwing) {
                this.upSwing = !this.upSwing;
            } else if (this.phaseChangeDelay <= 0) {
                this.upSwing = !this.upSwing;
                this.phaseChangeDelay = 1000;
            } else if (!this.upSwing) {
                this.phaseChangeDelay -= timedelta;
            }
        }

        const radius = ((1-this.phase) * this.maxRadius) + (this.phase * this.minRadius);
        const rotSpeed = ((1-this.phase) * this.minSpeed) + (this.phase * this.maxSpeed);
        this.rotation = (this.rotation + (rotSpeed * timedelta))%(2*Math.PI);

        ctx.translate(this.screenWidth - (2*this.maxRadius) - 20, this.screenHeight - (2*this.maxRadius) - 20);
        ctx.rotate(this.rotation);
    
        for (let i = 0; i < this.numCircles; i++) {
            const x = Math.cos(this.angle*i) * radius;
            const y = Math.sin(this.angle*i) * radius;
    
            ctx.beginPath();
            ctx.arc(x, y, this.circleSize, 0, 2 * Math.PI);
            ctx.fill();
            ctx.stroke();
        }
    
        ctx.restore();
    }

    reset() {
        this.rotation = 0;
        this.phase = 0;
        this.upSwing = true;
    }
}