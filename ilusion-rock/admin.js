
import { db, el, money } from './config.js';

const $ = s => document.querySelector(s);
const form = $('#productForm');

let items = [];
let existing = [];
let selectedFiles = [];
let previewURLs = [];
let sizeStock = {};
let busy = false;
let authorized = false;


// ==========================================
// MENSAJES DEL SISTEMA
// ==========================================

function msg(text, type = 'info') {

    const message = $('#message');

    message.textContent = text;
    message.dataset.type = type;
}

function fail(error) {

    console.error(error);

    msg(
        error.message || String(error),
        'error'
    );
}


// ==========================================
// FUNCIONES AUXILIARES
// ==========================================

function button(text, action, cls = 'outline') {

    const b = el('button', text, cls);

    b.type = 'button';
    b.onclick = action;

    return b;
}

function normalize(text) {

    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '');
}


// CATEGORÍAS DE INDUMENTARIA CON TALLES

function isClothing(category) {

    const clothingCategories = [

        'Remeras',
        'Puperas',
        'Buzos',
        'Baby tee',
        'Baby tee sin manga',
        'Musculosas unisex',
        'Pantalones Bali',
        'Remeras niños',
        'Remeras lisas'

    ];

    return clothingCategories.includes(category);

}


function quantity(value) {

    const n = Number(value);

    return Number.isSafeInteger(n) && n >= 0
        ? n
        : 0;
}

function scrollTopAdmin() {

    $('.admin-wrap').scrollIntoView({
        behavior: 'smooth'
    });
}


// ==========================================
// BLOQUEAR ACCIONES DURANTE EL GUARDADO
// ==========================================

function setBusy(value) {

    busy = value;

    $('#saveProduct').disabled = value;
    $('#deleteProduct').disabled = value;
    $('#logout').disabled = value;
    $('#reset').disabled = value;
    $('#closeEditor').disabled = value;
    $('#newProduct').disabled = value;
    $('#showProducts').disabled = value;

    $('#saveProduct').textContent = value
        ? 'Procesando...'
        : '✓ Guardar producto';
}


// ==========================================
// ESTADÍSTICAS DEL ADMINISTRADOR
// ==========================================

function updateStats() {

    $('#statProducts').textContent = items.length;

    $('#statStock').textContent = items.reduce(
        (total, p) => total + quantity(p.stock),
        0
    );

    $('#statActive').textContent = items.filter(
        p => p.active
    ).length;

    $('#statSoldOut').textContent = items.filter(
        p => quantity(p.stock) === 0
    ).length;
}


// ==========================================
// MOSTRAR LISTADO DE PRODUCTOS
// ==========================================

function renderProducts() {

    const root = $('#list');

    root.replaceChildren();

    const search = normalize(
        $('#adminSearch').value
    );

    const category = $('#adminCategory').value;

    const filtered = items.filter(p => {

        const matchesSearch = normalize(
            `${p.name} ${p.category} ${p.band || ''}`
        ).includes(search);

        const matchesCategory =
            category === 'Todos'
            || p.category === category;

        return matchesSearch && matchesCategory;
    });

    if (!filtered.length) {

        root.append(
            el(
                'p',
                'No encontramos productos.',
                'admin-empty'
            )
        );

        return;
    }

    for (const p of filtered) {

        const card = el(
            'article',
            null,
            'admin-product-card'
        );

        const top = el(
            'div',
            null,
            'admin-product-top'
        );

        // FOTOGRAFÍA PRINCIPAL

        if (p.images?.length) {

            const img = el('img');

            img.src = p.images[0];
            img.alt = p.name;
            img.loading = 'lazy';
            img.className = 'admin-product-image';

            top.append(img);
        }

        // INFORMACIÓN DEL PRODUCTO

        const info = el(
            'div',
            null,
            'admin-product-info'
        );

        info.append(
            el('small', p.category),
            el('h3', p.name),
            el(
                'strong',
                money(p.price),
                'admin-product-price'
            ),
            el(
                'p',
                `${quantity(p.stock)} unidades disponibles`
            )
        );

        const status = el(
            'span',
            !p.active
                ? 'Oculto'
                : p.stock === 0
                    ? 'Agotado'
                    : 'Publicado',
            !p.active
                ? 'admin-status inactive'
                : p.stock === 0
                    ? 'admin-status sold-out'
                    : 'admin-status active'
        );

        info.append(status);

        top.append(info);

        card.append(top);

        // STOCK POR TALLE

        if (p.sizes?.length) {

            const sizes = el(
                'div',
                null,
                'admin-product-sizes'
            );

            for (const size of p.sizes) {

                const amount = quantity(
                    p.stock_by_size?.[size]
                );

                const badge = el(
                    'span',
                    `${size}: ${amount}`,
                    amount === 0
                        ? 'admin-size-badge agotado'
                        : 'admin-size-badge'
                );

                sizes.append(badge);
            }

            card.append(sizes);
        }

        // BOTONES

        const actions = el(
            'div',
            null,
            'admin-product-actions'
        );

        actions.append(
            button(
                '✎ Editar producto',
                () => editProduct(p),
                'btn'
            ),
            button(
                p.active ? 'Ocultar' : 'Publicar',
                () => toggleProduct(p)
            )
        );

        card.append(actions);

        root.append(card);
    }
}


// ==========================================
// CARGAR PRODUCTOS DESDE SUPABASE
// ==========================================


async function load() {

    const { data, error } = await db
        .from('products')
        .select('*')
        .order('name');

    if (error) throw error;

    items = data || [];

    updateBandOptions();

    updateStats();

    renderProducts();

}


// ==========================================
// BANDAS Y ARTISTAS DISPONIBLES
// ==========================================

function updateBandOptions() {

    const root = $('#bandOptions');

    if (!root) return;

    root.replaceChildren();

    const bands = new Map();

    for (const p of items) {

        const band = String(p.band || '')
            .trim()
            .replace(/\s+/g, ' ');

        if (band) {

            const key = normalize(band);

            if (!bands.has(key)) {
                bands.set(key, band);
            }

        }

    }

    const sortedBands = [...bands.values()]
        .sort((a, b) => a.localeCompare(b, 'es'));

    for (const band of sortedBands) {

        const option = document.createElement('option');

        option.value = band;

        root.append(option);

    }

}


// ==========================================
// MOSTRAR U OCULTAR PRODUCTOS
// ==========================================

async function toggleProduct(p) {

    if (busy || !authorized) return;

    setBusy(true);

    try {

        const { error } = await db
            .from('products')
            .update({
                active: !p.active
            })
            .eq('id', p.id)
            .select('id')
            .single();

        if (error) throw error;

        await load();

        msg(
            p.active
                ? 'Producto ocultado correctamente.'
                : 'Producto publicado correctamente.',
            'success'
        );

    } catch (error) {

        fail(error);

    } finally {

        setBusy(false);
    }
}


// ==========================================
// NAVEGACIÓN DEL ADMINISTRADOR
// ==========================================

function showProducts() {

    if (busy) return;

    $('#productsPanel').hidden = false;
    $('#editorPanel').hidden = true;

    $('#showProducts').setAttribute(
        'aria-pressed',
        'true'
    );

    scrollTopAdmin();
}

function showEditor() {

    $('#productsPanel').hidden = true;
    $('#editorPanel').hidden = false;

    $('#showProducts').setAttribute(
        'aria-pressed',
        'false'
    );

    $('#editorPanel').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}


// ==========================================
// LIMPIAR FORMULARIO
// ==========================================

function clearPreviewURLs() {

    for (const url of previewURLs) {
        URL.revokeObjectURL(url);
    }

    previewURLs = [];
}

function resetForm() {

    HTMLFormElement.prototype.reset.call(form); 

    form.elements.id.value = '';
    form.elements.stock.value = '0';
    form.elements.sizes.value = '';
    form.elements.active.checked = false;

    existing = [];
    selectedFiles = [];
    sizeStock = {};

    clearPreviewURLs();

    $('#photos').value = '';
    $('#newSize').value = '';
    $('#uploadStatus').textContent = '';
    $('#generalStock').value = 0;

    $('#formTitle').textContent = 'Nuevo producto';
    $('#deleteProduct').hidden = true;

    $('#hasSizes').checked = true;

    sizeStock = {
        S: 0,
        M: 0,
        L: 0,
        XL: 0
    };

    renderExistingPhotos();
    renderPhotoPreview();
    renderSizeRows();
    updateStockMode();
}

function newProduct() {

    if (busy || !authorized) return;

    resetForm();

    showEditor();
}


// ==========================================
// EDITAR PRODUCTO EXISTENTE
// ==========================================

function editProduct(p) {

    if (busy || !authorized) return;

    resetForm();

    
for (const key of [
    'id',
    'name',
    'category',
    'band',
    'description',
    'price'
]) {

    form.elements[key].value = p[key] ?? '';

}


    form.elements.active.checked = p.active;

    existing = [...(p.images || [])];

    const sizes = Array.isArray(p.sizes)
        ? p.sizes
        : [];

    $('#hasSizes').checked =
        sizes.length > 0 || isClothing(p.category);

    sizeStock = Object.fromEntries(
        sizes.map(size => [
            size,
            quantity(p.stock_by_size?.[size])
        ])
    );

    if (
        $('#hasSizes').checked
        && !sizes.length
    ) {

        sizeStock = {
            S: 0,
            M: 0,
            L: 0,
            XL: 0
        };
    }

    $('#generalStock').value = quantity(p.stock);

    $('#formTitle').textContent = 'Editar ' + p.name;

    $('#deleteProduct').hidden = false;

    renderExistingPhotos();
    renderSizeRows();
    updateStockMode();

    showEditor();
}


// ==========================================
// MODO DE STOCK: CON O SIN TALLES
// ==========================================

function updateStockMode() {

    const hasSizes = $('#hasSizes').checked;

    $('#sizeStockSection').hidden = !hasSizes;

    $('#generalStockSection').hidden = hasSizes;

    updateTotalStock();
}


// ==========================================
// CALCULAR STOCK TOTAL
// ==========================================

function updateTotalStock() {

    const hasSizes = $('#hasSizes').checked;

    const total = hasSizes

        ? Object.values(sizeStock).reduce(
            (sum, n) => sum + quantity(n),
            0
        )

        : quantity($('#generalStock').value);

    $('#totalStock').textContent =
        `${total} unidades`;

    form.elements.stock.value = total;

    form.elements.sizes.value = hasSizes
        ? Object.keys(sizeStock).join(', ')
        : '';
}


// ==========================================
// MOSTRAR TALLES Y CANTIDADES
// ==========================================

function renderSizeRows() {

    const root = $('#sizeStockRows');

    root.replaceChildren();

    for (const size of Object.keys(sizeStock)) {

        const row = el(
            'div',
            null,
            'admin-size-row'
        );

        const name = el(
            'strong',
            `Talle ${size}`
        );

        const controls = el(
            'div',
            null,
            'admin-size-controls'
        );

        // CAMPO DE CANTIDAD

        const input = el('input');

        input.type = 'number';
        input.min = '0';
        input.step = '1';

        input.value = quantity(sizeStock[size]);

        input.setAttribute(
            'aria-label',
            `Stock talle ${size}`
        );

        input.oninput = () => {

            if (busy) return;

            sizeStock[size] = quantity(input.value);

            updateTotalStock();
        };

        input.onblur = () => {

            input.value = quantity(input.value);
        };

        // DISMINUIR STOCK

        const minus = button('−', () => {

            if (busy) return;

            sizeStock[size] = Math.max(
                0,
                quantity(sizeStock[size]) - 1
            );

            input.value = sizeStock[size];

            updateTotalStock();
        });

        // AUMENTAR STOCK

        const plus = button('+', () => {

            if (busy) return;

            sizeStock[size] =
                quantity(sizeStock[size]) + 1;

            input.value = sizeStock[size];

            updateTotalStock();
        });

        // ELIMINAR TALLE

        const remove = button(
            '×',
            () => {

                if (busy) return;

                if (sizeStock[size] > 0) {

                    const confirmed = confirm(
                        `El talle ${size} tiene unidades. ¿Querés eliminarlo igualmente?`
                    );

                    if (!confirmed) return;
                }

                delete sizeStock[size];

                renderSizeRows();

                updateTotalStock();
            },
            'admin-remove-size'
        );

        remove.setAttribute(
            'aria-label',
            `Eliminar talle ${size}`
        );

        controls.append(
            minus,
            input,
            plus,
            remove
        );

        row.append(
            name,
            controls
        );

        root.append(row);
    }

    updateTotalStock();
}


// ==========================================
// AGREGAR TALLE PERSONALIZADO
// ==========================================

function addSize() {

    if (busy) return;

    const input = $('#newSize');

    const size = input.value
        .trim()
        .toUpperCase();

    if (!size) return;

    if (!/^[A-Z0-9ÁÉÍÓÚÑ .\/-]{1,20}$/.test(size)) {

        msg('Ingresá un talle válido.', 'error');

        return;
    }

    if (
        Object.prototype.hasOwnProperty.call(
            sizeStock,
            size
        )
    ) {

        msg('Ese talle ya existe.', 'error');

        return;
    }

    sizeStock[size] = 0;

    input.value = '';

    renderSizeRows();
}


// ==========================================
// FOTOGRAFÍAS EXISTENTES
// ==========================================

function renderExistingPhotos() {

    const root = $('#existingPhotos');

    root.replaceChildren();

    existing.forEach((src, index) => {

        const card = el(
            'div',
            null,
            'admin-photo-card'
        );

        const img = el('img');

        img.src = src;
        img.alt = 'Fotografía del producto';

        card.append(img);

        if (index === 0) {

            card.append(
                el(
                    'small',
                    'Imagen principal',
                    'admin-photo-main'
                )
            );

        } else {

            card.append(
                button(
                    'Hacer principal',
                    () => {

                        if (busy) return;

                        const selected =
                            existing.splice(index, 1)[0];

                        existing.unshift(selected);

                        renderExistingPhotos();
                    },
                    'outline'
                )
            );
        }

        card.append(
            button(
                'Eliminar foto',
                () => {

                    if (busy) return;

                    existing.splice(index, 1);

                    renderExistingPhotos();
                },
                'admin-danger'
            )
        );

        root.append(card);
    });
}


// ==========================================
// VALIDAR FOTOGRAFÍAS
// ==========================================

function validatePhoto(file) {

    const formats = [
        'image/jpeg',
        'image/png',
        'image/webp'
    ];

    if (!formats.includes(file.type)) {

        throw Error(
            'Usá fotografías JPG, PNG o WEBP.'
        );
    }

    if (file.size > 5 * 1024 * 1024) {

        throw Error(
            'Cada fotografía debe pesar menos de 5 MB.'
        );
    }

    if (!file.size) {

        throw Error(
            'La fotografía seleccionada está vacía.'
        );
    }
}


// ==========================================
// VISTA PREVIA DE NUEVAS FOTOGRAFÍAS
// ==========================================

function renderPhotoPreview() {

    clearPreviewURLs();

    const root = $('#photoPreview');

    root.replaceChildren();

    selectedFiles.forEach((file, index) => {

        const url = URL.createObjectURL(file);

        previewURLs.push(url);

        const card = el(
            'div',
            null,
            'admin-photo-card'
        );

        const img = el('img');

        img.src = url;
        img.alt = file.name;

        card.append(
            img,
            el('small', 'Nueva fotografía')
        );

        card.append(
            button(
                'Quitar',
                () => {

                    if (busy) return;

                    selectedFiles.splice(index, 1);

                    renderPhotoPreview();

                    $('#uploadStatus').textContent =
                        `${selectedFiles.length} fotografías nuevas seleccionadas.`;
                },
                'admin-danger'
            )
        );

        root.append(card);
    });
}


// ==========================================
// SELECCIONAR FOTOGRAFÍAS
// ==========================================

$('#photos').onchange = () => {

    if (busy) {

        $('#photos').value = '';

        return;
    }

    try {

        const files = Array.from(
            $('#photos').files
        );

        for (const file of files) {

            validatePhoto(file);
        }

        selectedFiles.push(...files);

        renderPhotoPreview();

        $('#uploadStatus').textContent =
            `${selectedFiles.length} fotografías nuevas seleccionadas.`;

    } catch (error) {

        fail(error);

    } finally {

        $('#photos').value = '';
    }
};


// ==========================================
// SUBIR FOTOGRAFÍAS A SUPABASE STORAGE
// ==========================================

async function uploadPhoto(file) {

    validatePhoto(file);

    const extensions = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp'
    };

    const extension = extensions[file.type];

    const path =
        `products/${crypto.randomUUID()}.${extension}`;

    const { error } = await db.storage
        .from('product-images')
        .upload(path, file, {
            cacheControl: '3600',
            contentType: file.type,
            upsert: false
        });

    if (error) throw error;

    const { data } = db.storage
        .from('product-images')
        .getPublicUrl(path);

    return data.publicUrl;
}


// ==========================================
// GUARDAR PRODUCTO
// ==========================================

form.onsubmit = async e => {

    e.preventDefault();

    if (busy || !authorized) return;

    if (!form.reportValidity()) return;

    setBusy(true);

    try {

        const f = new FormData(form);

        const name = f.get('name').trim();

        if (!name) {

            throw Error(
                'Ingresá el nombre del producto.'
            );
        }

        const price = f.get('price') === ''
            ? null
            : Number(f.get('price'));

        if (
            price !== null
            && (
                !Number.isFinite(price)
                || price <= 0
            )
        ) {

            throw Error('Ingresá un precio válido.');
        }

        const category = f.get('category');

        const hasSizes = $('#hasSizes').checked;

        if (isClothing(category) && !hasSizes) {

            throw Error(
                'Esta categoría requiere al menos un talle.'
            );
        }

        const sizes = hasSizes
            ? Object.keys(sizeStock)
            : [];

        if (hasSizes && !sizes.length) {

            throw Error(
                'Agregá al menos un talle.'
            );
        }

        const stockBySize = hasSizes

            ? Object.fromEntries(
                sizes.map(size => [
                    size,
                    quantity(sizeStock[size])
                ])
            )

            : {};

        const stock = hasSizes

            ? Object.values(stockBySize).reduce(
                (sum, n) => sum + n,
                0
            )

            : Number($('#generalStock').value);

        if (
            !Number.isSafeInteger(stock)
            || stock < 0
            || stock > 2147483647
        ) {

            throw Error(
                'Ingresá una cantidad de stock válida.'
            );
        }

        const active = f.has('active');

        const images = [...existing];

        const files = [...selectedFiles];

        if (
            active
            && !images.length
            && !files.length
        ) {

            throw Error(
                'Agregá al menos una fotografía para publicar.'
            );
        }

        // SUBIR LAS NUEVAS FOTOGRAFÍAS

        for (let i = 0; i < files.length; i++) {

            $('#uploadStatus').textContent =
                `Subiendo fotografía ${i + 1} de ${files.length}...`;

            const url = await uploadPhoto(files[i]);

            images.push(url);
        }

        // INFORMACIÓN PARA SUPABASE

      
        const product = {

            name,

            category,

            band: f.get('band').trim()
                .replace(/\s+/g, ' ') || null,

            description:
                f.get('description').trim(),

            price,

            stock,

            sizes,

            stock_by_size: stockBySize,

            images,

            active

        };


        const id = f.get('id');

        // CREAR O ACTUALIZAR

        const query = id

            ? db.from('products')
                .update(product)
                .eq('id', id)

            : db.from('products')
                .insert(product);

        const { error } = await query
            .select('id')
            .single();

        if (error) throw error;

        resetForm();

        await load();

        msg(
            id
                ? '✓ Producto actualizado correctamente.'
                : '✓ Nuevo producto creado correctamente.',
            'success'
        );

        setBusy(false);

        showProducts();

    } catch (error) {

        fail(error);

        $('#uploadStatus').textContent =
            'No se pudo completar el guardado. Revisá el mensaje del sistema.';

    } finally {

        setBusy(false);
    }
};


// ==========================================
// ELIMINAR PRODUCTO
// ==========================================

$('#deleteProduct').onclick = async () => {

    if (busy || !authorized) return;

    const id = form.elements.id.value;

    if (!id) return;

    const name = form.elements.name.value;

    const confirmed = confirm(
        `¿Seguro que querés eliminar "${name}"? Esta acción no se puede deshacer.`
    );

    if (!confirmed) return;

    setBusy(true);

    try {

        const { error } = await db
            .from('products')
            .delete()
            .eq('id', id)
            .select('id')
            .single();

        if (error) throw error;

        resetForm();

        await load();

        msg(
            'Producto eliminado correctamente.',
            'success'
        );

        setBusy(false);

        showProducts();

    } catch (error) {

        fail(error);

    } finally {

        setBusy(false);
    }
};


// ==========================================
// VERIFICAR SESIÓN Y PERMISOS
// ==========================================

async function session() {

    authorized = false;

    $('#panel').hidden = true;
    $('#login').hidden = true;

    const { data, error } =
        await db.auth.getSession();

    if (error) throw error;

    const currentSession = data.session;

    if (!currentSession) {

        $('#login').hidden = false;

        msg('Ingresá con tu cuenta autorizada.');

        return;
    }

    // VERIFICAR ADMINISTRADOR AUTORIZADO

    const {
        data: admin,
        error: adminError
    } = await db
        .from('admins')
        .select('user_id')
        .eq('user_id', currentSession.user.id)
        .maybeSingle();

    if (adminError) {

        $('#login').hidden = false;

        throw adminError;
    }

    if (!admin) {

        await db.auth.signOut();

        $('#login').hidden = false;

        msg(
            'Esta cuenta no tiene permisos de administración.',
            'error'
        );

        return;
    }

    await load();

    authorized = true;

    $('#login').hidden = true;
    $('#panel').hidden = false;

    $('#productsPanel').hidden = false;
    $('#editorPanel').hidden = true;

    msg(
        '✓ Sesión iniciada correctamente.',
        'success'
    );
}


// ==========================================
// INICIAR SESIÓN
// ==========================================

$('#login').onsubmit = async e => {

    e.preventDefault();

    if (!db) return;

    const login = e.target;

    const submit = login.querySelector(
        '[type="submit"]'
    );

    submit.disabled = true;

    try {

        const f = new FormData(login);

        const { error } =
            await db.auth.signInWithPassword({

                email: f.get('email').trim(),

                password: f.get('password')

            });

        if (error) throw error;

        login.reset();

        await session();

    } catch (error) {

        authorized = false;

        $('#login').hidden = false;

        $('#panel').hidden = true;

        fail(error);

    } finally {

        submit.disabled = false;
    }
};


// ==========================================
// CERRAR SESIÓN
// ==========================================

$('#logout').onclick = async () => {

    if (busy) return;

    try {

        const { error } =
            await db.auth.signOut();

        if (error) throw error;

        authorized = false;

        items = [];

        resetForm();

        $('#list').replaceChildren();

        updateStats();

        await session();

    } catch (error) {

        fail(error);
    }
};


// ==========================================
// BUSCADOR Y FILTROS
// ==========================================

$('#adminSearch').oninput = renderProducts;

$('#adminCategory').onchange = renderProducts;


// ==========================================
// BOTONES DE NAVEGACIÓN
// ==========================================

$('#showProducts').onclick = showProducts;

$('#newProduct').onclick = newProduct;

$('#closeEditor').onclick = showProducts;

$('#reset').onclick = () => {

    if (busy) return;

    resetForm();

    showProducts();
};


// ==========================================
// EVENTOS DEL STOCK
// ==========================================

$('#hasSizes').onchange = () => {

    if (
        !$('#hasSizes').checked
        && isClothing($('#productCategory').value)
    ) {

        $('#hasSizes').checked = true;

        msg(
            'Las remeras y los buzos deben tener talles.',
            'error'
        );
    }

    updateStockMode();
};

$('#generalStock').oninput = updateTotalStock;

$('#addSize').onclick = addSize;

$('#newSize').onkeydown = e => {

    if (e.key === 'Enter') {

        e.preventDefault();

        addSize();
    }
};

$('#productCategory').onchange = () => {

    if (busy) return;

    const category = $('#productCategory').value;

    $('#hasSizes').checked = isClothing(category);

    if (
        $('#hasSizes').checked
        && !Object.keys(sizeStock).length
    ) {

        sizeStock = {
            S: 0,
            M: 0,
            L: 0,
            XL: 0
        };
    }

    renderSizeRows();

    updateStockMode();
};


// ==========================================
// INICIAR ADMINISTRADOR
// ==========================================

if (!db) {

    msg(
        'No hay conexión con Supabase.',
        'error'
    );

} else {

    try {

        resetForm();

        await session();

    } catch (error) {

        authorized = false;

        $('#panel').hidden = true;

        $('#login').hidden = false;

        fail(error);
    }
}
