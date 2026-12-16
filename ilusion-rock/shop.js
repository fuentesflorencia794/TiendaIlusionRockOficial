
import { catalog, money, whatsapp, el, WA } from './config.js';

const $ = s => document.querySelector(s);

let products = [];
let category = 'Todos';
let selectedBand = '';
let favOnly = false;
let checking = false;
let catalogReady = false;
let paymentSnapshot = '';


// ==========================================
// ALMACENAMIENTO LOCAL
// ==========================================

function read(k) {
    try {
        const data = JSON.parse(localStorage.getItem(k));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

let fav = read('ir-fav');

let cart = read('ir-cart').filter(x =>
    x &&
    typeof x.id === 'string' &&
    typeof x.size === 'string' &&
    Number.isSafeInteger(x.qty) &&
    x.qty > 0
);

const save = () => {
    localStorage.setItem('ir-fav', JSON.stringify(fav));
    localStorage.setItem('ir-cart', JSON.stringify(cart));
};


// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

const btn = (t, fn, cls = 'outline') => {
    const b = el('button', t, cls);
    b.type = 'button';
    b.onclick = fn;
    return b;
};

function image(src, alt) {
    const i = el('img');
    i.src = src;
    i.alt = alt;
    i.loading = 'lazy';
    return i;
}

function normalize(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}

function bandKey(value) {
    return normalize(value)
        .trim()
        .replace(/\s+/g, ' ');
}

function requiereTalle(p) {
    return [
        'Remeras',
        'Puperas',
        'Buzos',
        'Baby tee',
        'Baby tee sin manga',
        'Musculosas unisex',
        'Pantalones Bali',
        'Remeras niños',
        'Remeras lisas'
    ].includes(p.category)
        || p.sizes?.length > 0;
}

function cantidadValida(value) {
    const n = Number(value);

    return Number.isSafeInteger(n) && n >= 0
        ? n
        : 0;
}


// ==========================================
// NOTIFICACIONES ESTÉTICAS
// ==========================================

function notificar(titulo, mensaje, tipo = 'success') {

    const destino =
        document.querySelector('dialog[open]')
        || document.body;

    let container =
        document.querySelector('#toastContainer');

    if (!container) {
        container = el('div', null, 'toast-container');

        container.id = 'toastContainer';

        container.setAttribute('aria-live', 'polite');
    }

    destino.append(container);

    for (const anterior of [...container.children]) {
        if (anterior.dataset.title === titulo) {
            anterior.remove();
        }
    }

    const toast = el(
        'div',
        null,
        `toast toast-${tipo}`
    );

    toast.dataset.title = titulo;

    const iconos = {
        success: '✓',
        error: '!',
        warning: '!',
        info: 'i',
        favorite: '♥'
    };

    const icono = el(
        'div',
        iconos[tipo] || 'i',
        'toast-icon'
    );

    const contenido = el(
        'div',
        null,
        'toast-content'
    );

    contenido.append(
        el('strong', titulo),
        el('p', mensaje)
    );

    const cerrar = btn(
        '×',
        () => quitarToast(toast),
        'toast-close'
    );

    cerrar.setAttribute(
        'aria-label',
        'Cerrar notificación'
    );

    const barra = el(
        'div',
        null,
        'toast-progress'
    );

    toast.append(
        icono,
        contenido,
        cerrar,
        barra
    );

    container.append(toast);

    setTimeout(() => {
        quitarToast(toast);
    }, 4500);
}

function quitarToast(toast) {
    if (!toast.isConnected) return;

    toast.classList.add('toast-exit');

    setTimeout(() => {
        toast.remove();
    }, 250);
}


// ==========================================
// CONTROL DE STOCK
// ==========================================

function stockDisponible(p, talle = 'Sin talle') {

    if (!p || !p.active) return 0;

    if (requiereTalle(p)) {

        if (!p.sizes?.includes(talle)) {
            return 0;
        }

        return cantidadValida(
            p.stock_by_size?.[talle]
        );
    }

    return talle === 'Sin talle'
        ? cantidadValida(p.stock)
        : 0;
}

function stockTotal(p) {

    if (requiereTalle(p)) {

        return (p.sizes || []).reduce(
            (total, talle) =>
                total + stockDisponible(p, talle),
            0
        );
    }

    return stockDisponible(p);
}

function cantidadEnCarrito(id, talle) {

    return cart
        .filter(x =>
            x.id === id &&
            x.size === talle
        )
        .reduce((total, x) => total + x.qty, 0);
}

function unidadesRestantes(p, talle) {

    return Math.max(
        0,
        stockDisponible(p, talle)
        - cantidadEnCarrito(p.id, talle)
    );
}

function avisarLimite(p, talle) {

    const disponible = stockDisponible(p, talle);

    if (disponible === 0) {

        notificar(
            'Producto agotado',
            talle === 'Sin talle'
                ? 'Este producto no tiene stock disponible.'
                : `El talle ${talle} está agotado.`,
            'error'
        );

        return;
    }

    notificar(
        '¡Llegaste al límite!',
        talle === 'Sin talle'
            ? 'Ya agregaste todas las unidades disponibles de este producto.'
            : `Ya agregaste todas las unidades disponibles del talle ${talle}.`,
        'warning'
    );
}


// ==========================================
// NUEVOS FILTROS POR CATEGORÍA Y BANDA
// ==========================================

function filters() {

    const root = $('#filters');

    root.replaceChildren();

    const categorias = [
        ...new Set(
            products
                .filter(p => p.active)
                .map(p => p.category)
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b, 'es'));

    if (
        category !== 'Todos'
        && !categorias.includes(category)
    ) {
        category = 'Todos';
    }

    // BANDAS DISPONIBLES SEGÚN LA CATEGORÍA

    const bands = new Map();

    for (const p of products) {

        if (!p.active) continue;

        if (
            category !== 'Todos'
            && p.category !== category
        ) continue;

        const name = String(p.band || '')
            .trim()
            .replace(/\s+/g, ' ');

        const key = bandKey(name);

        if (key && !bands.has(key)) {
            bands.set(key, name);
        }
    }

    if (!bands.has(selectedBand)) {
        selectedBand = '';
    }

    // FUNCIÓN PARA CREAR DESPLEGABLES

    function makeSelect(
        id,
        title,
        options,
        value,
        change
    ) {

        const label = el(
            'label',
            title,
            'catalog-filter-field'
        );

        label.htmlFor = id;

        const select = el('select');

        select.id = id;

        for (const [key, text] of options) {

            const option = el('option', text);

            option.value = key;

            select.append(option);
        }

        select.value = value;

        select.onchange = () => {
            change(select.value);
        };

        label.append(select);

        root.append(label);

        return select;
    }

    // SELECTOR DE CATEGORÍAS

    makeSelect(
        'catalogCategory',
        'Categoría',
        [
            ['Todos', 'Todas las categorías'],
            ...categorias.map(c => [c, c])
        ],
        category,
        value => {

            category = value;

            selectedBand = '';

            filters();

            render();

            $('#catalogCategory').focus();
        }
    );

    // SELECTOR DE BANDAS

    const bandSelect = makeSelect(
        'catalogBand',
        'Banda / Artista',
        [
            [
                '',
                bands.size
                    ? 'Todas las bandas'
                    : 'Sin bandas asignadas'
            ],
            ...[...bands.entries()].sort(
                (a, b) =>
                    a[1].localeCompare(b[1], 'es')
            )
        ],
        selectedBand,
        value => {

            selectedBand = value;

            render();
        }
    );

    bandSelect.disabled = !bands.size;

    // BOTÓN PARA LIMPIAR FILTROS

    root.append(
        btn(
            'Limpiar filtros ×',
            () => {

                category = 'Todos';

                selectedBand = '';

                favOnly = false;

                $('#search').value = '';

                $('#favToggle').setAttribute(
                    'aria-pressed',
                    'false'
                );

                filters();

                render();

                $('#catalogCategory').focus();
            },
            'outline catalog-clear'
        )
    );
}


// ==========================================
// MOSTRAR PRODUCTOS
// ==========================================

function render() {

    const grid = $('#products');

    grid.replaceChildren();

    const q = bandKey($('#search').value);

    const visible = products.filter(p =>

        p.active

        && (category === 'Todos'
            || p.category === category)

        && (!selectedBand
            || bandKey(p.band) === selectedBand)

        && (!favOnly || fav.includes(p.id))

        && bandKey(
            `${p.name} ${p.category} ${p.band || ''}`
        ).includes(q)

    );

    $('#status').textContent = visible.length

        ? `${visible.length} ${
            visible.length === 1
                ? 'producto'
                : 'productos'
        }`

        : 'No encontramos productos con esos filtros.';

    for (const p of visible) {

        const card = el(
            'article',
            null,
            'product reveal'
        );

        const agotado = stockTotal(p) === 0;

        if (p.images?.length) {
            card.append(
                image(p.images[0], p.name)
            );
        }

        // PRODUCTO AGOTADO

        if (agotado) {

            card.append(
                el(
                    'span',
                    'AGOTADO',
                    'producto-agotado'
                )
            );
        }

        // FAVORITOS

        const heart = btn(

            fav.includes(p.id) ? '♥' : '♡',

            () => {

                const estaba = fav.includes(p.id);

                fav = estaba
                    ? fav.filter(x => x !== p.id)
                    : [...fav, p.id];

                save();

                render();

                notificar(
                    estaba
                        ? 'Favorito eliminado'
                        : '¡Guardado en favoritos!',
                    estaba
                        ? 'El producto ya no está en tus favoritos.'
                        : 'Encontralo en tu lista de favoritos.',
                    estaba ? 'info' : 'favorite'
                );
            },

            'favorite'
        );

        heart.setAttribute(
            'aria-label',
            'Favorito: ' + p.name
        );

        heart.setAttribute(
            'aria-pressed',
            fav.includes(p.id)
        );

        card.append(heart);

        // INFORMACIÓN DEL PRODUCTO

        const info = el(
            'div',
            null,
            'product-info'
        );

        info.append(
            el('small', p.category),
            el('h3', p.name),
            el('p', money(p.price))
        );

        // VER PRODUCTO

        const ver = btn(
            'Ver producto',
            () => detail(p),
            'outline'
        );

        // AGREGAR AL CARRITO

        const agregar = btn(
            agotado
                ? 'Sin stock'
                : '🛒 Agregar al carrito',
            () => elegirTalle(p, info),
            'btn'
        );

        agregar.disabled = agotado;

        info.append(ver, agregar);

        card.append(info);

        grid.append(card);
    }
}


// ==========================================
// VER PRODUCTO: GALERÍA Y TALLES
// ==========================================

function detail(p) {

    const root = $('#detailBody');

    root.replaceChildren();

    const gallery = el(
        'div',
        null,
        'detail-images'
    );

    for (const src of p.images || []) {

        gallery.append(
            image(src, p.name)
        );
    }

    root.append(
        gallery,
        el('h2', p.name),
        el('p', money(p.price))
    );

    if (p.band) {
        root.append(
            el('p', `Banda / Artista: ${p.band}`)
        );
    }

    if (p.description) {

        root.append(
            el('p', p.description)
        );
    }

    // TALLES DISPONIBLES

    if (requiereTalle(p)) {

        const talles = el(
            'div',
            null,
            'detalle-talles'
        );

        talles.append(
            el('strong', 'Talles')
        );

        if (p.sizes?.length) {

            const lista = el(
                'div',
                null,
                'lista-talles'
            );

            for (const s of p.sizes) {

                const disponible =
                    stockDisponible(p, s);

                const etiqueta = el(
                    'span',
                    s,
                    disponible > 0
                        ? 'talle-etiqueta'
                        : 'talle-etiqueta talle-agotado'
                );

                etiqueta.title = disponible > 0
                    ? 'Disponible'
                    : 'Agotado';

                etiqueta.setAttribute(
                    'aria-label',
                    `${s}: ${
                        disponible > 0
                            ? 'Disponible'
                            : 'Agotado'
                    }`
                );

                lista.append(etiqueta);
            }

            talles.append(lista);

        } else {

            talles.append(
                el('p', 'Sin talles disponibles')
            );
        }

        talles.append(
            el(
                'small',
                'Los talles tachados están agotados.',
                'leyenda-talles'
            )
        );

        root.append(talles);
    }

    if (stockTotal(p) === 0) {

        root.append(
            el(
                'p',
                'Producto agotado',
                'texto-agotado'
            )
        );
    }

    $('#detail').showModal();
}


// ==========================================
// SELECCIONAR TALLE
// ==========================================

function elegirTalle(p, info) {

    if (stockTotal(p) === 0) {

        notificar(
            'Producto agotado',
            'Por el momento no hay unidades disponibles.',
            'error'
        );

        return;
    }

    const anterior = info.querySelector(
        '.selector-talles'
    );

    if (anterior) {
        anterior.remove();
        return;
    }

    // PRODUCTOS SIN TALLE

    if (!requiereTalle(p)) {

        agregarCarrito(
            p,
            'Sin talle',
            info
        );

        return;
    }

    // PRODUCTOS CON TALLES

    const selector = el(
        'div',
        null,
        'selector-talles'
    );

    selector.append(
        el('strong', 'Seleccioná tu talle')
    );

    for (const talle of p.sizes || []) {

        const disponible =
            stockDisponible(p, talle);

        const restante =
            unidadesRestantes(p, talle);

        const boton = btn(

            talle,

            () => {

                if (
                    agregarCarrito(
                        p,
                        talle,
                        info
                    )
                ) {
                    selector.remove();
                }
            },

            'talle-btn'
        );

        if (disponible === 0) {

            boton.disabled = true;

            boton.classList.add(
                'talle-agotado'
            );

            boton.title = 'Talle agotado';

            boton.setAttribute(
                'aria-label',
                `Talle ${talle} agotado`
            );

        } else if (restante === 0) {

            boton.disabled = true;

            boton.classList.add(
                'talle-limite'
            );

            boton.title =
                'Todas las unidades están en tu carrito';

            boton.setAttribute(
                'aria-label',
                `Talle ${talle}: límite alcanzado`
            );

        } else {

            boton.title =
                `${restante} unidades disponibles`;
        }

        selector.append(boton);
    }

    selector.append(
        el(
            'small',
            'Los talles tachados no están disponibles.',
            'leyenda-talles'
        )
    );

    selector.append(
        btn(
            'Cancelar',
            () => selector.remove(),
            'outline'
        )
    );

    info.append(selector);
}


// ==========================================
// AGREGAR AL CARRITO
// ==========================================

function agregarCarrito(p, talle, info) {

    if (checking || !catalogReady) return false;

    if (unidadesRestantes(p, talle) <= 0) {

        avisarLimite(p, talle);

        return false;
    }

    const existing = cart.find(x =>
        x.id === p.id &&
        x.size === talle
    );

    if (existing) {

        existing.qty++;

    } else {

        cart.push({
            id: p.id,
            size: talle,
            qty: 1
        });
    }

    save();

    renderCart();

    const anterior = info.querySelector(
        '.aviso-carrito'
    );

    if (anterior) {
        anterior.remove();
    }

    const aviso = el(
        'p',
        '✓ Agregado al carrito',
        'aviso-carrito'
    );

    info.append(aviso);

    setTimeout(() => {
        aviso.remove();
    }, 2500);

    notificar(
        '¡Producto agregado!',
        talle === 'Sin talle'
            ? `${p.name} ya está en tu carrito.`
            : `${p.name} · Talle ${talle}`,
        'success'
    );

    return true;
}


// ==========================================
// MOSTRAR CARRITO
// ==========================================

function renderCart() {

    const root = $('#cartItems');

    root.replaceChildren();

    let total = 0;
    let unknown = false;
    let invalid = false;

    for (const x of cart) {

        const p = products.find(
            p => p.id === x.id
        );

        const row = el(
            'div',
            null,
            'cart-row'
        );

        const informacion = el('div');

        if (!p) {

            informacion.append(
                el(
                    'strong',
                    'Producto no disponible'
                ),
                el(
                    'p',
                    'Este producto ya no está en el catálogo.'
                )
            );

            const quitar = btn(
                '×',
                () => {

                    if (checking) return;

                    cart = cart.filter(
                        y => y !== x
                    );

                    save();

                    renderCart();
                }
            );

            quitar.setAttribute(
                'aria-label',
                'Quitar producto no disponible'
            );

            row.append(informacion, quitar);

            root.append(row);

            invalid = true;

            continue;
        }

        const nombre = x.size === 'Sin talle'
            ? p.name
            : `${p.name} · Talle ${x.size}`;

        informacion.append(

            el('strong', nombre),

            el(
                'p',
                `Cantidad: ${x.qty}`
            ),

            el(
                'p',
                p.price == null
                    ? 'Precio a confirmar'
                    : `Subtotal: ${
                        money(p.price * x.qty)
                    }`
            )
        );

        const disponible =
            stockDisponible(p, x.size);

        if (
            cantidadEnCarrito(p.id, x.size)
            > disponible
        ) {

            invalid = true;

            informacion.append(
                el(
                    'p',
                    `Stock disponible: ${disponible}. Ajustá la cantidad.`,
                    'texto-agotado'
                )
            );
        }

        // DISMINUIR CANTIDAD

        const quitar = btn('−', () => {

            if (checking) return;

            x.qty--;

            cart = cart.filter(
                y => y.qty > 0
            );

            save();

            renderCart();
        });

        quitar.setAttribute(
            'aria-label',
            'Disminuir cantidad'
        );

        // AUMENTAR CANTIDAD

        const sumar = btn('+', () => {

            if (checking) return;

            if (
                unidadesRestantes(p, x.size)
                <= 0
            ) {

                avisarLimite(p, x.size);

                return;
            }

            x.qty++;

            save();

            renderCart();
        });

        sumar.setAttribute(
            'aria-label',
            'Aumentar cantidad'
        );

        row.append(
            informacion,
            quitar,
            sumar
        );

        root.append(row);

        if (p.price == null) {

            unknown = true;

        } else {

            total += p.price * x.qty;
        }
    }

    $('#count').textContent = cart.reduce(
        (n, x) => n + x.qty,
        0
    );

    $('#total').textContent = cart.length

        ? unknown

            ? 'Total a confirmar'

            : `Total de productos: ${money(total)}`

        : 'Tu carrito está vacío.';

    $('#checkout').disabled =
        !cart.length ||
        checking ||
        invalid ||
        !catalogReady;

    save();
}


// ==========================================
// VERIFICAR STOCK Y PRECIOS ACTUALIZADOS
// ==========================================

function resumenActual() {

    return JSON.stringify(
        cart.map(x => {

            const p = products.find(
                p => p.id === x.id
            );

            return {
                id: x.id,
                size: x.size,
                qty: x.qty,
                price: p?.price ?? null,
                name: p?.name ?? null
            };
        })
    );
}

async function verificarPedido() {

    const anterior = resumenActual();

    const actualizados = await catalog();

    products = actualizados;

    catalogReady = true;

    filters();

    render();

    renderCart();

    for (const x of cart) {

        const p = products.find(
            p => p.id === x.id
        );

        if (
            !p ||
            cantidadEnCarrito(x.id, x.size)
                > stockDisponible(p, x.size)
        ) {

            return {
                valido: false,
                motivo: 'stock'
            };
        }
    }

    if (anterior !== resumenActual()) {

        return {
            valido: false,
            motivo: 'precio'
        };
    }

    return {
        valido: true
    };
}

function avisarPedidoActualizado(resultado) {

    if (resultado.motivo === 'stock') {

        notificar(
            'El stock se actualizó',
            'Revisá tu carrito y ajustá las cantidades antes de continuar.',
            'warning'
        );

    } else {

        notificar(
            'Tu pedido se actualizó',
            'Hay cambios en los productos o precios. Revisá el nuevo total antes de continuar.',
            'warning'
        );
    }
}


// ==========================================
// CONFIGURACIÓN DE PAGO
// ==========================================

const datosBancariosVerificados = true;


// ==========================================
// CALCULAR TOTAL DEL PEDIDO
// ==========================================

function calcularTotalPedido() {

    let total = 0;
    let pendiente = false;

    for (const x of cart) {

        const p = products.find(
            p => p.id === x.id
        );

        if (!p || p.price == null) {

            pendiente = true;

        } else {

            total += p.price * x.qty;
        }
    }

    return {
        total,
        pendiente
    };
}


// ==========================================
// PROCEDER AL PAGO
// ==========================================

$('#checkout').onclick = async () => {

    if (
        !cart.length ||
        checking ||
        !catalogReady
    ) return;

    checking = true;

    $('#checkout').disabled = true;

    $('#checkout').textContent =
        'Verificando disponibilidad...';

    try {

        const resultado =
            await verificarPedido();

        if (!resultado.valido) {

            avisarPedidoActualizado(resultado);

            return;
        }

        const {
            total,
            pendiente
        } = calcularTotalPedido();

        const habilitado =
            datosBancariosVerificados
            && !pendiente;

        $('#paymentTotal').textContent = pendiente

            ? 'Total a confirmar'

            : `Total de productos: ${money(total)}`;

        $('#datosBancarios').hidden =
            !habilitado;

        $('#estadoPago').textContent = pendiente

            ? 'Consultanos el importe final de tu pedido.'

            : !datosBancariosVerificados

                ? 'Datos de pago pendientes de confirmación.'

                : 'Confirmá stock y costo de entrega antes de transferir.';

        $('#copiarAlias').disabled =
            !habilitado;

        $('#sendPayment').textContent = habilitado

            ? 'Enviar pedido y comprobante por WhatsApp ↗'

            : 'Enviar resumen del pedido por WhatsApp ↗';

        paymentSnapshot = resumenActual();

        $('#cart').close();

        $('#payment').showModal();

    } catch (error) {

        console.error(error);

        notificar(
            'No pudimos verificar tu pedido',
            'Revisá tu conexión a internet y volvé a intentarlo.',
            'error'
        );

    } finally {

        checking = false;

        $('#checkout').textContent =
            'Procesar pago';

        renderCart();
    }
};


// ==========================================
// COPIAR ALIAS BANCARIO
// ==========================================

$('#copiarAlias').onclick = async () => {

    const {
        pendiente
    } = calcularTotalPedido();

    if (
        !datosBancariosVerificados
        || pendiente
        || checking
    ) return;

    const alias =
        $('#aliasPago').textContent.trim();

    try {

        await navigator.clipboard.writeText(
            alias
        );

        $('#copiarAlias').textContent =
            '✓ Copiado';

        notificar(
            '¡Alias copiado!',
            'Ya podés pegarlo en tu aplicación bancaria.',
            'success'
        );

        setTimeout(() => {

            $('#copiarAlias').textContent =
                'Copiar alias';

        }, 2000);

    } catch {

        notificar(
            'Copiá el alias manualmente',
            alias,
            'info'
        );
    }
};


// ==========================================
// VOLVER AL CARRITO
// ==========================================

$('#backToCart').onclick = () => {

    if (checking) return;

    $('#payment').close();

    renderCart();

    $('#cart').showModal();
};


// ==========================================
// ENVIAR PEDIDO POR WHATSAPP
// ==========================================

$('#paymentForm').onsubmit = async e => {

    e.preventDefault();

    if (
        !cart.length ||
        checking
    ) return;

    const nombre =
        $('#customerName').value.trim();

    const entrega =
        $('#deliveryMethod').value;

    if (!nombre || !entrega) {

        notificar(
            'Completá tus datos',
            'Ingresá tu nombre y seleccioná cómo querés recibir el pedido.',
            'warning'
        );

        return;
    }

    const ventana = window.open(
        'about:blank',
        '_blank'
    );

    if (ventana) {
        ventana.opener = null;
    }

    checking = true;

    $('#sendPayment').disabled = true;

    try {

        // VERIFICAR NUEVAMENTE EL PEDIDO

        const resultado =
            await verificarPedido();

        if (
            !resultado.valido ||
            paymentSnapshot !== resumenActual()
        ) {

            if (ventana) ventana.close();

            if ($('#payment').open) {
                $('#payment').close();
            }

            if (!$('#cart').open) {
                $('#cart').showModal();
            }

            avisarPedidoActualizado(

                resultado.valido

                    ? {
                        valido: false,
                        motivo: 'precio'
                    }

                    : resultado
            );

            return;
        }

        const {
            total,
            pendiente
        } = calcularTotalPedido();

        const pedido = cart.map(x => {

            const p = products.find(
                p => p.id === x.id
            );

            const talle = x.size === 'Sin talle'
                ? ''
                : ` - Talle ${x.size}`;

            const subtotal = p.price == null
                ? 'Precio a confirmar'
                : money(p.price * x.qty);

            return `• ${x.qty} × ${p.name}${talle} — ${subtotal}`;

        }).join('\n');

        const importe = pendiente
            ? 'A confirmar'
            : money(total);

        const mensajePago =

            pendiente ||
            !datosBancariosVerificados

                ? 'Quisiera confirmar el importe final y los datos de pago.'

                : 'Les envío el resumen de mi pedido para coordinar la entrega. Si ya realicé la transferencia, adjunto el comprobante.';

        const mensaje =

            '🤘 *NUEVO PEDIDO - ILUSIÓN ROCK*\n\n' +

            '*Cliente:* ' + nombre + '\n\n' +

            '*PRODUCTOS SELECCIONADOS*\n' +

            pedido + '\n\n' +

            '*TOTAL DE PRODUCTOS:* ' +

            importe + '\n\n' +

            '*Modalidad de entrega:* ' +

            entrega + '\n\n' +

            mensajePago + '\n\n' +

            '¡Muchas gracias!';

        const url =
            `https://wa.me/${WA}?text=${
                encodeURIComponent(mensaje)
            }`;

        if (ventana) {

            ventana.location.href = url;

        } else {

            window.location.href = url;
        }

        notificar(
            'Pedido preparado',
            'Revisá el mensaje y envialo desde WhatsApp.',
            'success'
        );

    } catch (error) {

        if (ventana) ventana.close();

        console.error(error);

        notificar(
            'No pudimos preparar el pedido',
            'Revisá tu conexión e intentá nuevamente.',
            'error'
        );

    } finally {

        checking = false;

        $('#sendPayment').disabled = false;

        renderCart();
    }
};


// ==========================================
// ABRIR Y CERRAR VENTANAS
// ==========================================

$('#cartOpen').onclick = () => {

    if (!catalogReady) {

        notificar(
            'Cargando catálogo',
            'Actualizá la página si el catálogo no se carga.',
            'info'
        );

        return;
    }

    renderCart();

    $('#cart').showModal();
};

document.querySelectorAll(
    'dialog .close'
).forEach(b => {

    b.onclick = () => {

        if (checking) return;

        b.closest('dialog').close();
    };
});

document.querySelectorAll(
    'dialog'
).forEach(dialog => {

    dialog.addEventListener(
        'cancel',
        e => {

            if (checking) {
                e.preventDefault();
            }
        }
    );
});


// ==========================================
// BUSCADOR DE PRODUCTOS Y BANDAS
// ==========================================

$('#search').oninput = render;


// ==========================================
// MOSTRAR FAVORITOS
// ==========================================

$('#favToggle').onclick = () => {

    favOnly = !favOnly;

    $('#favToggle').setAttribute(
        'aria-pressed',
        favOnly
    );

    render();
};


// ==========================================
// FORMULARIO DE PERSONALIZADOS
// ==========================================

$('#customForm').onsubmit = e => {

    e.preventDefault();

    const f = new FormData(e.target);

    whatsapp(

        `Hola Ilusión Rock! Quiero cotizar un personalizado.

Producto: ${f.get('type')}
Cantidad: ${f.get('qty')}
Idea: ${f.get('idea')}`

    );
};


// ==========================================
// INICIAR CATÁLOGO
// ==========================================

try {

    products = await catalog();

    catalogReady = true;

    filters();

    render();

    renderCart();

} catch (error) {

    catalogReady = false;

    $('#status').textContent =
        'No se pudo cargar el catálogo. Probá recargar la página.';

    $('#checkout').disabled = true;

    console.error(error);

    notificar(
        'No pudimos cargar el catálogo',
        'Revisá tu conexión a internet y actualizá la página.',
        'error'
    );
}
