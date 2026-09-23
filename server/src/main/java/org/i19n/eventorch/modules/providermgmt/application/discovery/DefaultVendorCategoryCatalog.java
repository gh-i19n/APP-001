package org.i19n.eventorch.modules.providermgmt.application.discovery;

import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.Map;

/** One owner for provider-specific category vocabulary; it can later read a table. */
@Component
public class DefaultVendorCategoryCatalog implements VendorCategoryCatalog {
    private static final Map<VendorCategory, VendorCategoryMapping> MAPPINGS =
        new EnumMap<>(VendorCategory.class);

    static {
        MAPPINGS.put(VendorCategory.VENUE,
            new VendorCategoryMapping("activity.events_venue,tourism.sights.conference_centre"));
        MAPPINGS.put(VendorCategory.CATERING, new VendorCategoryMapping("catering"));
        MAPPINGS.put(VendorCategory.PRODUCTION,
            new VendorCategoryMapping("commercial.video_and_music,commercial.elektronics,activity.events_venue"));
        MAPPINGS.put(VendorCategory.SOUND_AV,
            new VendorCategoryMapping("commercial.elektronics,commercial.video_and_music"));
        MAPPINGS.put(VendorCategory.PHOTOGRAPHY, new VendorCategoryMapping("service.photographer"));
        MAPPINGS.put(VendorCategory.FLORIST, new VendorCategoryMapping("commercial.florist"));
        MAPPINGS.put(VendorCategory.DECOR,
            new VendorCategoryMapping("commercial.furniture_and_interior,commercial.wedding"));
        MAPPINGS.put(VendorCategory.TRANSPORT,
            new VendorCategoryMapping("rental.car,service.taxi,public_transport"));
        MAPPINGS.put(VendorCategory.STAFFING, new VendorCategoryMapping("service"));
        MAPPINGS.put(VendorCategory.ACCOMMODATION, new VendorCategoryMapping("accommodation"));
        MAPPINGS.put(VendorCategory.INTERPRETATION,
            new VendorCategoryMapping("education.language_school,service"));
        MAPPINGS.put(VendorCategory.CULTURAL_EXPERIENCES,
            new VendorCategoryMapping("entertainment.culture,tourism.attraction"));
        MAPPINGS.put(VendorCategory.GENERAL_SERVICE, new VendorCategoryMapping("service"));
    }

    @Override
    public VendorCategoryMapping forCategory(VendorCategory category) {
        VendorCategoryMapping mapping = MAPPINGS.get(category);
        if (mapping == null) throw new IllegalArgumentException("Unsupported supplier category: " + category);
        return mapping;
    }
}
