export const getAppHeight = (type: 'page' | 'tab-content' | 'tab-search-card') => {
    const appHeight = document.querySelector('#microApp_energy')?.clientHeight || 0
    if (type === 'page') {
        return appHeight
    } else if (type === 'tab-content') {
        return appHeight - 56
    } else if (type === 'tab-search-card') {
        return appHeight - 56 - 130
    }
    return appHeight
}
