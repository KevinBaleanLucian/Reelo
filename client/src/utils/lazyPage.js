import { lazy } from "react";
import {track} from './routeLoading.js';

const RELOAD_KEY='reelo:chunk-reload';

function isChunkError(error) {
  return /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(
    String(error?.message)
  );
}

function clearReloadFlag(module) {
    try {
        sessionStorage.removeItem(RELOAD_KEY);
    } catch {

    }
    return module;
}

function recover(error){
    if(isChunkError(error)){
        try {
            if(!sessionStorage.getItem(RELOAD_KEY)){
                sessionStorage.setItem(RELOAD_KEY,'1');
                window.location.reload();
                return new Promise(() => {});
            }
        } catch {

        }
    }
    throw error;
}

export function lazyPage(loader){
    let promise=null;

    const fetchModule=() => {
        promise ??= loader().catch((error) => {
            promise=null;
            throw error;
        });
        return promise;
    };

    const Component=lazy(() => track(fetchModule().then(clearReloadFlag,recover)));
    Component.preload=() => {
        fetchModule().catch(() => {});
    };
    return Component;
}