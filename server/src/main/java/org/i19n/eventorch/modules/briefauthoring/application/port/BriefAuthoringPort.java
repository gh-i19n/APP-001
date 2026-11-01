package org.i19n.eventorch.modules.briefauthoring.application.port;

import org.i19n.eventorch.modules.briefauthoring.domain.BriefContent;
import java.util.List;

public interface BriefAuthoringPort {
    record Proposal(String key, String value, String evidence) {}
    boolean available();
    String provider();
    String model();
    List<Proposal> generate(String intent, String instruction, BriefContent current, boolean initial);
}
