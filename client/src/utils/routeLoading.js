let pending=0;
const listeners=new Set();

function emit() {
    listeners.forEach((listener) => listener());
}

export function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function getPending() {
    return pending;
}

export function track(promise){
    pending+=1;
    emit();
    return promise.finally(() => {
        pending-=1;
        emit();
    });
}
