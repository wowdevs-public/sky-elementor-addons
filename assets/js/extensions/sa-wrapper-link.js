;jQuery('body').on('click', '.sa-element-link', function () {
    var $element = jQuery(this),
        data = $element.data('sa-element-link');

    // Keep a reference to the temporary link instead of finding it again with a selector
    // built from the saved element ID (that ID is editable and may hold selector syntax).
    if ($element.data('saLinkBusy') || !data || !data.url) {
        return;
    }

    var $link = jQuery(document.createElement('a')).prop({
        href: data.url,
        target: data.is_external ? '_blank' : '_self',
        className: 'sa-d-none',
        rel: data.nofollow ? 'nofollow noreferrer' : ''
    });

    $element.data('saLinkBusy', true);
    jQuery('body').append($link);
    $link[0].click();

    setTimeout(function () {
        $link.remove();
        $element.removeData('saLinkBusy');
    }, 1000);
});
