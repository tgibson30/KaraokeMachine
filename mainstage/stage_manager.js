function stage_manager() {
    console.log("Initializing mainstage");
    let context = mainstage_init();
    
    console.log("Playing startup animation");
    startup_animation(context);
}