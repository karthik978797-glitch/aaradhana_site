
    // Open before the first paint. Direct section links go straight to their destination.
    (() => {
      const intro = document.getElementById("studio-intro");
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      if (reduced.matches || !intro.showModal || (location.hash && location.hash !== "#home")) return;

      const title = intro.querySelector("img");
      const soundButton = intro.querySelector(".intro-sound");
      const sound = new Audio("assets/intro-impact.mp3");
      const dismiss = () => {
        sound.pause();
        intro.close();
      };
      async function playSound() {
        try {
          await sound.play();
          soundButton.textContent = "Mute";
        } catch (error) {
          if (error.name !== "NotAllowedError") return;
          soundButton.textContent = "Play with sound";
        }
        soundButton.hidden = false;
      }
      const start = () => {
        if (!intro.open || intro.classList.contains("playing")) return;
        clearTimeout(fallback);
        intro.classList.toggle("title-loaded", title.naturalWidth > 0);
        intro.classList.add("playing");
        playSound();
      };
      intro.showModal();
      intro.querySelector(".intro-skip").addEventListener("click", dismiss);
      soundButton.addEventListener("click", () => {
        if (!sound.paused) {
          sound.muted = !sound.muted;
          soundButton.textContent = sound.muted ? "Unmute" : "Mute";
          return;
        }
        // A user gesture can unlock audio. Restart the title and its impact together.
        soundButton.hidden = true;
        intro.classList.remove("playing");
        void intro.offsetWidth;
        clearTimeout(deadline);
        deadline = setTimeout(dismiss, 3400);
        start();
      });
      intro.addEventListener("animationend", event => {
        if (event.target === intro) dismiss();
      });
      reduced.addEventListener("change", dismiss);
      window.addEventListener("hashchange", dismiss);
      // Bound the wait even if the title file or animations are unavailable.
      const fallback = setTimeout(start, 800);
      let deadline = setTimeout(dismiss, 3900);
      intro.addEventListener("close", () => {
        sound.pause();
        clearTimeout(fallback);
        clearTimeout(deadline);
        reduced.removeEventListener("change", dismiss);
        window.removeEventListener("hashchange", dismiss);
        intro.remove();
      }, { once: true });
      title.src = title.dataset.introSrc;
      title.decode().then(start, start);
    })();
  