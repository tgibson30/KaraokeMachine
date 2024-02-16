function mainstage_init() {
    var displayWidth = window.innerWidth;
    var displayHeight = window.innerHeight;
    var canvas = document.getElementById("mainstage");
    var scale = 2;
    canvas.style.width = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    canvas.width = displayWidth * scale;
    canvas.height = displayHeight * scale;
    ctx = canvas.getContext("2d");

    return ctx;
}