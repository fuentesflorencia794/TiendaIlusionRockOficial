
// ==========================================
// ILUSIÓN ROCK - CARRUSEL DE PERSONALIZADOS
// ==========================================

(() => {

    const carousel = document.querySelector(
        '#personalizadosCarousel'
    );

    if (!carousel) return;

    const slides = Array.from(
        carousel.querySelectorAll(
            '.personalizados-slide'
        )
    );

    const prevButton = document.querySelector(
        '#personalizadosPrev'
    );

    const nextButton = document.querySelector(
        '#personalizadosNext'
    );

    const dotsContainer = document.querySelector(
        '#personalizadosDots'
    );

    const pauseButton = document.querySelector(
        '#personalizadosPause'
    );

    if (
        slides.length === 0 ||
        !prevButton ||
        !nextButton ||
        !dotsContainer ||
        !pauseButton
    ) return;


    // ======================================
    // CONFIGURACIÓN
    // ======================================

    const intervalTime = 4000;

    const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    );

    let current = 0;

    let timer = null;

    let pausedByUser = reducedMotion.matches;

    let hovering = false;

    let focused = false;

    let visible = !('IntersectionObserver' in window);

    let touchStartX = 0;

    let touchStartY = 0;

    let touching = false;

    const total = slides.length;

    const dots = [];


    // ======================================
    // ÍNDICE CIRCULAR
    // ======================================

    function wrap(index) {

        return (index % total + total) % total;

    }


    // ======================================
    // ACTUALIZAR POSICIONES DEL CARRUSEL
    // ======================================

    function render() {

        slides.forEach((slide, index) => {

            slide.classList.remove(
                'is-active',
                'is-prev',
                'is-next',
                'is-far-prev',
                'is-far-next'
            );

            if (index === current) {

                slide.classList.add('is-active');

                slide.setAttribute(
                    'aria-hidden',
                    'false'
                );

            } else {

                slide.setAttribute(
                    'aria-hidden',
                    'true'
                );

                if (index === wrap(current - 1)) {

                    slide.classList.add('is-prev');

                } else if (
                    index === wrap(current + 1)
                ) {

                    slide.classList.add('is-next');

                } else if (
                    index === wrap(current - 2)
                ) {

                    slide.classList.add('is-far-prev');

                } else if (
                    index === wrap(current + 2)
                ) {

                    slide.classList.add('is-far-next');

                }

            }

        });

        dots.forEach((dot, index) => {

            dot.classList.toggle(
                'is-active',
                index === current
            );

            dot.setAttribute(
                'aria-pressed',
                String(index === current)
            );

        });

    }


    // ======================================
    // CAMBIAR IMAGEN
    // ======================================

    function goTo(index) {

        current = wrap(index);

        render();

    }

    function next() {

        goTo(current + 1);

    }

    function prev() {

        goTo(current - 1);

    }


    // ======================================
    // MOVIMIENTO AUTOMÁTICO
    // ======================================

    function stopAuto() {

        if (timer !== null) {

            clearInterval(timer);

            timer = null;

        }

    }

    function syncAuto() {

        stopAuto();

        if (
            pausedByUser ||
            hovering ||
            focused ||
            touching ||
            !visible ||
            document.hidden ||
            total < 2
        ) return;

        timer = setInterval(
            next,
            intervalTime
        );

    }


    // ======================================
    // CREAR INDICADORES INFERIORES
    // ======================================

    dotsContainer.replaceChildren();

    slides.forEach((slide, index) => {

        const dot = document.createElement(
            'button'
        );

        dot.type = 'button';

        dot.className = 'personalizados-dot';

        dot.setAttribute(
            'aria-label',
            `Ver diseño ${index + 1} de ${total}`
        );

        dot.addEventListener('click', () => {

            goTo(index);

            syncAuto();

        });

        dotsContainer.append(dot);

        dots.push(dot);

    });


    // ======================================
    // FLECHAS MANUALES
    // ======================================

    prevButton.addEventListener('click', () => {

        prev();

        syncAuto();

    });

    nextButton.addEventListener('click', () => {

        next();

        syncAuto();

    });


    // ======================================
    // BOTÓN PAUSAR / REPRODUCIR
    // ======================================

    function renderPauseButton() {

        pauseButton.textContent = pausedByUser
            ? '▶'
            : '❚❚';

        pauseButton.setAttribute(
            'aria-label',
            pausedByUser
                ? 'Reproducir carrusel'
                : 'Pausar carrusel'
        );

    }

    pauseButton.addEventListener('click', () => {

        pausedByUser = !pausedByUser;

        renderPauseButton();

        syncAuto();

    });


    // ======================================
    // PAUSAR AL PASAR EL MOUSE
    // ======================================

    carousel.addEventListener('mouseenter', () => {

        hovering = true;

        syncAuto();

    });

    carousel.addEventListener('mouseleave', () => {

        hovering = false;

        syncAuto();

    });


    // ======================================
    // NAVEGACIÓN POR TECLADO
    // ======================================

    carousel.addEventListener('focusin', () => {

        focused = true;

        syncAuto();

    });

    carousel.addEventListener('focusout', event => {

        if (
            !carousel.contains(event.relatedTarget)
        ) {

            focused = false;

            syncAuto();

        }

    });

    carousel.addEventListener('keydown', event => {

        if (event.key === 'ArrowRight') {

            event.preventDefault();

            next();

        }

        if (event.key === 'ArrowLeft') {

            event.preventDefault();

            prev();

        }

    });


    // ======================================
    // DESLIZAMIENTO EN CELULARES
    // ======================================

    carousel.addEventListener('touchstart', event => {

        if (event.touches.length !== 1) return;

        touching = true;

        touchStartX = event.touches[0].clientX;

        touchStartY = event.touches[0].clientY;

        syncAuto();

    }, { passive: true });


    carousel.addEventListener('touchend', event => {

        if (!touching) return;

        touching = false;

        const endX =
            event.changedTouches[0].clientX;

        const endY =
            event.changedTouches[0].clientY;

        const distanceX = endX - touchStartX;

        const distanceY = endY - touchStartY;

        if (
            Math.abs(distanceX) > 45 &&
            Math.abs(distanceX) > Math.abs(distanceY)
        ) {

            if (distanceX < 0) {

                next();

            } else {

                prev();

            }

        }

        syncAuto();

    }, { passive: true });


    carousel.addEventListener('touchcancel', () => {

        touching = false;

        syncAuto();

    }, { passive: true });


    // ======================================
    // PAUSAR CUANDO NO ESTÁ EN PANTALLA
    // ======================================

    if ('IntersectionObserver' in window) {

        const observer = new IntersectionObserver(
            entries => {

                visible = entries[0].isIntersecting;

                syncAuto();

            },
            {
                threshold: 0.2
            }
        );

        observer.observe(carousel);

    }


    // ======================================
    // PAUSAR SI CAMBIA DE PESTAÑA
    // ======================================

    document.addEventListener(
        'visibilitychange',
        syncAuto
    );


    // ======================================
    // RESPETAR PREFERENCIAS DE MOVIMIENTO
    // ======================================

    reducedMotion.addEventListener('change', event => {

        if (event.matches) {

            pausedByUser = true;

            renderPauseButton();

        }

        syncAuto();

    });


    // ======================================
    // INICIAR CARRUSEL
    // ======================================

    carousel.classList.add('carousel-ready');

    render();

    renderPauseButton();

    syncAuto();

})();
