
// ==========================================
// ILUSIÓN ROCK - CONFIGURACIÓN GENERAL
// ==========================================


// CONEXIÓN CON SUPABASE

export const URL = 'https://kxypzurnrfzlypunklho.supabase.co';

export const KEY = 'sb_publishable_mwjsV2--ilVgQYuMHlMnbg_RhzuEr5E';


// WHATSAPP DE ILUSIÓN ROCK

export const WA = '5491128556351';


// INICIAR CONEXIÓN CON LA BASE DE DATOS

const { createClient } = await import(
    'https://esm.sh/@supabase/supabase-js@2'
);

export const db = createClient(URL, KEY);


// ==========================================
// FORMATO DE PRECIOS
// ==========================================

export const money = n => {

    return n == null
        ? 'Consultar precio'
        : new Intl.NumberFormat('es-AR', {
            style: 'currency',
            currency: 'ARS',
            maximumFractionDigits: 0
        }).format(n);

};


// ==========================================
// ENVIAR MENSAJES POR WHATSAPP
// ==========================================

export const whatsapp = text => {

    window.open(
        `https://wa.me/${WA}?text=${encodeURIComponent(text)}`,
        '_blank',
        'noopener'
    );

};


// ==========================================
// OBTENER CATÁLOGO DESDE SUPABASE
// ==========================================

export async function catalog() {

    const { data, error } = await db
        .from('products')
        .select('*')
        .eq('active', true)
        .order('name');

    if (error) {

        console.error(
            'Error al cargar productos:',
            error.message
        );

        throw error;
    }

    console.log(
        'Productos cargados desde Supabase:',
        data.length
    );

    return data;

}


// ==========================================
// CREAR ELEMENTOS HTML
// ==========================================

export function el(tag, text, cls) {

    const e = document.createElement(tag);

    if (text != null) {
        e.textContent = text;
    }

    if (cls) {
        e.className = cls;
    }

    return e;

}
