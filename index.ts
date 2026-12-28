 /*
  * https://github.com/kraaden/unobtrusive-validation
  * Copyright (c) 2021 - Denys Krasnoshchok
  * MIT License
  */

interface IFormElement extends HTMLElement {
    value: string;
    type: string;
}

/**
 * List of handlers that will be executed after validation is finished for the submitted form.
 * You can use them to hide/show a spinner or do some additional work.
 */
export const validationHandlers: ((evt: Event, succeeded: boolean) => void)[] = [];

/**
 * List of validators used by the library to validate form elements.
 * You can add you own validators when needed.
 */
export const validators: ((element: IFormElement) => boolean)[] = [];

function radioGroup(input: HTMLInputElement): HTMLInputElement[] {
    if (!input.form || !input.name) {
        return [input];
    }
    const group: HTMLInputElement[] = [];
    for (let i = 0; i < input.form.elements.length; i++) {
        const other = input.form.elements[i] as HTMLInputElement;
        if (other.type === "radio" && other.name === input.name && !other.disabled) {
            group.push(other);
        }
    }
    return group;
}

function getElementValue(element: IFormElement): string {
    if (element.type === "radio") {
        for (const input of radioGroup(element as HTMLInputElement)) {
            if (input.checked) {
                return input.value;
            }
        }
        return "";
    }
    return element.value;
}

function findContainer(element: HTMLElement): HTMLSpanElement | null {
    return document.querySelector(`span[data-valmsg-for='${element.getAttribute("name")}']`) as HTMLSpanElement | null;
}

function isInt(value: string): boolean {
    return !isNaN(value as any) && Number.isInteger(parseFloat(value));
}

function clearError(element: HTMLElement) {
    const container = findContainer(element);
    if (container) {
        while (container.firstChild) {
            const child = container.firstChild;
            const parent = child.parentNode;
            if (parent) {
                parent.removeChild(child);
            }
        }
        container.classList.add("data-validation-valid");
    }
}

function validateElement(element: IFormElement): boolean {
    let success = true;
    for (const validator of validators) {
        success = success && validator(element);
    }
    if (success) {
        clearError(element);
    }
    return success;
}

function showError(element: HTMLElement, message: string) {
    clearError(element);
    const container = findContainer(element);
    if (container) {
        container.textContent = message;
        container.classList.add("field-validation-error");
    }
}

function requiredValidator(element: IFormElement): boolean {
    const message = element.getAttribute("data-val-required");
    if (message) {
        const val = getElementValue(element).trim();
        if (!val) {
            showError(element, message);
            return false;
        }
    }
    return true;
}

function numberValidator(element: IFormElement): boolean {
    const message = element.getAttribute("data-val-number");
    if (message) {
        const val = getElementValue(element).trim();
        if (!isInt(val)) {
            showError(element, message);
            return false;
        }
    }
    return true;
}

function lengthValidator(element: IFormElement): boolean {
    const errorMsg = element.getAttribute("data-val-length");
    const minlen = element.getAttribute("data-val-length-min");
    const maxlen = element.getAttribute("data-val-length-max");
    const value = getElementValue(element);
    if (errorMsg && value) {
        if (maxlen) {
            const max = parseInt(maxlen, 10);
            if (value.length > max) {
                showError(element, errorMsg);
                return false;
            }
        }
        if (minlen) {
            const min = parseInt(minlen, 10);
            if (value.length < min) {
                showError(element, errorMsg);
                return false;
            }
        }
    }
    return true;
}

function regexValidator(element: IFormElement): boolean {
    const errorMsg = element.getAttribute("data-val-regex");
    const regexPattern = element.getAttribute("data-val-regex-pattern");
    const value = getElementValue(element);
    if (errorMsg && regexPattern && value) {
        if (!value.match(`^${regexPattern}$`)) {
            showError(element, errorMsg);
            return false;
        }
    }
    return true;
}

function equalityValidator(element: IFormElement): boolean {
    const errorMsg = element.getAttribute("data-val-equalto");
    const other = element.getAttribute("data-val-equalto-other") || "";
    const name = other.replace(/[^0-9a-zA-Z_]/g, '');
    if (name) {
        const anotherField = document.querySelector("[name='" + name + "']") as IFormElement;
        if (errorMsg && anotherField) {
            if (anotherField.value !== element.value) {
                showError(element, errorMsg);
                return false;
            }
        }
    }

    return true;
}

function rangeValidator(element: IFormElement): boolean {
    const errorMsg = element.getAttribute("data-val-range");
    const minval = element.getAttribute("data-val-range-min");
    const maxval = element.getAttribute("data-val-range-max");
    const value = getElementValue(element);

    if (errorMsg && isInt(value)) {
        const number = parseInt(value, 10);
        if (minval) {
            const min = parseInt(minval, 10);
            if (number < min) {
                showError(element, errorMsg);
                return false;
            }
        }
        if (maxval) {
            const max = parseInt(maxval, 10);
            if (number > max) {
                showError(element, errorMsg);
                return false;
            }
        }
    }
    return true;
}

function addChangeListener(element: HTMLElement) {
    if (element.nodeName === "TEXTAREA") {
        element.addEventListener("keyup", () => {
            validateElement(element as HTMLTextAreaElement);
        });
        return;
    }
    if (element.nodeName === "INPUT") {
        const input = element as HTMLInputElement;
        if (input.type === "text" || input.type === "password") {
            input.addEventListener("keyup", () => {
                validateElement(input);
            });
            return;
        }
    }
    if (element.nodeName === "SELECT") {
        const select = element as HTMLSelectElement;
        select.addEventListener("change", () => {
            validateElement(select);
        });
    }
}

function validateForm(form: HTMLFormElement): boolean {
    let valid = true;
    const submit = form.getAttribute("data-submitted");
    
    if (!submit) {
        form.setAttribute("data-submitted", "true");
    }

    const validatedRadios: HTMLInputElement[] = [];
    var inputs = form.querySelectorAll<HTMLInputElement>("input, textarea, select");

    [].forEach.call(inputs, function(input: HTMLInputElement) {
        if (input.type === "hidden") {
            return;
        }
        if (input.type === "radio") {
            if (input.disabled || validatedRadios.indexOf(input) !== -1) {
                return;
            }
            const group = radioGroup(input);
            let target = input;
            for (const radio of group) {
                validatedRadios.push(radio);
                if (radio.hasAttribute("data-val-required")) {
                    target = radio;
                }
                if (!submit) {
                    radio.addEventListener("change", () => validateElement(target));
                }
            }
            valid = validateElement(target) && valid;
            return;
        }
        if (!submit) {
            addChangeListener(input);
        }
        const current = validateElement(input);
        valid = valid && current;
    });
    
    return valid;
}

validators.push(requiredValidator);
validators.push(lengthValidator);
validators.push(regexValidator);
validators.push(rangeValidator);
validators.push(numberValidator);
validators.push(equalityValidator);

function executeHandlers(evt: Event, succeeded: boolean) {
    for (let handler of validationHandlers) {
        handler(evt, succeeded);
    }
}

window.addEventListener('DOMContentLoaded', function() {
    var elements = document.querySelectorAll<HTMLFormElement>('form');

    [].forEach.call(elements, function(form: HTMLFormElement) {
        form.addEventListener("submit", function(ev) {
            if (!validateForm(form)) {
                executeHandlers(ev, false);
                ev.preventDefault();
                return;
            }

            executeHandlers(ev, true);
        });
    });
});