package org.i19n.eventorch;

import org.junit.jupiter.api.Test;
import org.i19n.eventorch.modules.event.application.plan.port.PlanningAgentGateway;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class EventorchApplicationTests {

    @Autowired
    private PlanningAgentGateway planningAgentGateway;

    @Test
    void contextLoads() {
    }

    @Test
    void planAgentGatewayDefaultsToDeterministicProvider() {
        assertThat(planningAgentGateway.providerName()).isEqualTo("deterministic");
    }

}
