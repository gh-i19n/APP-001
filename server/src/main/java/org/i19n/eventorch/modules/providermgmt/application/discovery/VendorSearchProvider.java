package org.i19n.eventorch.modules.providermgmt.application.discovery;

import java.util.List;

/** Adapter boundary for live supplier-listing sources. */
public interface VendorSearchProvider {
    VendorSource source();
    List<VendorResult> search(VendorSearchRequest request);
}
